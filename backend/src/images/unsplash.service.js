import { BadRequestException, Dependencies, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ImagesService } from './images.service';

const API = 'https://api.unsplash.com';
const IMAGE_HOST = 'images.unsplash.com';
const PER_PAGE = 18;
const MAX_QUERY = 100;
const MAX_PAGE = 50;
const MAX_BYTES = 15 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

const toPhoto = (photo) => ({
  id: photo.id,
  thumb: photo.urls.small,
  color: photo.color,
  alt: photo.alt_description ?? '',
  author: photo.user.name,
  author_url: `${photo.user.links.html}?utm_source=my-editor&utm_medium=referral`,
});

@Injectable()
@Dependencies(ConfigService, ImagesService)
export class UnsplashService {
  logger = new Logger(UnsplashService.name);

  constructor(configService, imagesService) {
    this.key = configService.get('UNSPLASH_ACCESS_KEY');
    this.imagesService = imagesService;
  }

  async call(path, params = {}) {
    if (!this.key) throw new ServiceUnavailableException({ error: 'Unsplash no está configurado' });
    const url = new URL(`${API}${path}`);
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
    let res;
    try {
      res = await fetch(url, {
        headers: { Authorization: `Client-ID ${this.key}`, 'Accept-Version': 'v1' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ServiceUnavailableException({ error: 'No se pudo conectar con Unsplash' });
    }
    if (res.status === 403 || res.status === 429) {
      throw new ServiceUnavailableException({ error: 'Unsplash alcanzó su límite por ahora. Probá más tarde.' });
    }
    if (res.status === 404) throw new BadRequestException({ error: 'Foto no encontrada' });
    if (!res.ok) {
      this.logger.error(`Unsplash respondió ${res.status} en ${path}`);
      throw new ServiceUnavailableException({ error: 'Unsplash no está disponible' });
    }
    return res.json();
  }

  async search(query, page) {
    const q = String(query ?? '').trim().slice(0, MAX_QUERY);
    if (!q) return { photos: [], has_more: false };
    const current = Math.min(Math.max(Number.parseInt(page, 10) || 1, 1), MAX_PAGE);
    const data = await this.call('/search/photos', { query: q, page: current, per_page: PER_PAGE, content_filter: 'high' });
    return { photos: data.results.map(toPhoto), has_more: current < data.total_pages && current < MAX_PAGE };
  }

  async download(photoId) {
    const photo = await this.call(`/photos/${photoId}`);
    const source = new URL(photo.urls.regular);
    if (source.hostname !== IMAGE_HOST) throw new BadRequestException({ error: 'Foto no válida' });
    this.call(new URL(photo.links.download_location).pathname).catch(() => {});
    let res;
    try {
      res = await fetch(source, { signal: AbortSignal.timeout(TIMEOUT_MS * 3) });
    } catch {
      throw new ServiceUnavailableException({ error: 'No se pudo descargar la foto' });
    }
    if (!res.ok) throw new ServiceUnavailableException({ error: 'No se pudo descargar la foto' });
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length > MAX_BYTES) throw new BadRequestException({ error: 'La foto es demasiado pesada' });
    return buffer;
  }

  async importPhoto(userId, noteId, photoId) {
    await this.imagesService.ensureCanEdit(userId, noteId);
    const buffer = await this.download(photoId);
    return this.imagesService.upload(userId, noteId, { buffer });
  }
}

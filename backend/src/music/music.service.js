import { Dependencies, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';

// Previews de 30 segundos de la API pública de iTunes (sin clave ni cuenta)
const ITUNES_SEARCH = 'https://itunes.apple.com/search';
const CACHE_MS = 60 * 60 * 1000;
const cache = new Map();

const cached = async (key, load) => {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
};

async function itunes(params) {
  const url = `${ITUNES_SEARCH}?${new URLSearchParams(params)}`;
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  } catch {
    throw new ServiceUnavailableException({ error: 'No se pudo consultar la música' });
  }
  if (!res.ok) throw new ServiceUnavailableException({ error: 'No se pudo consultar la música' });
  const data = await res.json();
  return data.results ?? [];
}

@Injectable()
@Dependencies()
export class MusicService {
  async searchArtists(query) {
    const results = await cached(`artists:${query.toLowerCase()}`, () =>
      itunes({ term: query, entity: 'musicArtist', limit: '8' }),
    );
    const seen = new Set();
    return results
      .filter((r) => r.artistName && r.artistId && !seen.has(r.artistId) && seen.add(r.artistId))
      .map((r) => ({ id: String(r.artistId), name: r.artistName }));
  }

  async randomTrack(artistName, excludeId) {
    const key = artistName.toLowerCase();
    const tracks = await cached(`tracks:${key}`, async () => {
      const results = await itunes({ term: artistName, entity: 'song', limit: '200' });
      return results
        .filter((r) => r.previewUrl && r.artistName?.toLowerCase() === key)
        .map((r) => ({
          id: String(r.trackId),
          title: r.trackName,
          album: r.collectionName ?? '',
          preview: r.previewUrl,
          artwork: (r.artworkUrl100 ?? '').replace('100x100', '300x300'),
        }));
    });
    if (!tracks.length) throw new NotFoundException({ error: 'No encontramos canciones de ese artista' });
    const pool = tracks.length > 1 ? tracks.filter((t) => t.id !== excludeId) : tracks;
    return pool[Math.floor(Math.random() * pool.length)];
  }
}

import { BadRequestException, Dependencies, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull } from 'typeorm';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { NotesEntity } from '../notes/notes.entity';
import { NoteMemberEntity } from '../sharing/note-member.entity';
import { UsersEntity } from '../users/users.entity';
import { NoteImageEntity } from './note-image.entity';
import { ImageStorageService } from './image-storage.service';

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif']);
const MAX_INPUT_PIXELS = 40_000_000;
const FULL_WIDTH = 1600;
const THUMB_WIDTH = 600;
const THUMB_QUALITY = 65;
const UNUSED_GRACE_MINUTES = 10;
const PRUNE_DELAY_MS = 60_000;
const AVATAR_SIZE = 256;
const AVATAR_QUALITY = 80;
const IMAGE_ID = /^[0-9a-f-]{36}$/;

const fullKey = (id) => `${id}.webp`;
const thumbKey = (id) => `${id}-thumb.webp`;
const avatarKey = (id) => `${id}-avatar.webp`;

@Injectable()
@Dependencies(
  getRepositoryToken(NoteImageEntity),
  getRepositoryToken(NotesEntity),
  getRepositoryToken(NoteMemberEntity),
  getRepositoryToken(UsersEntity),
  ImageStorageService,
)
export class ImagesService {
  logger = new Logger(ImagesService.name);

  constructor(imagesRepository, notesRepository, noteMemberRepository, usersRepository, storage) {
    this.usersRepository = usersRepository;
    this.pruneTimers = new Map();
    this.imagesRepository = imagesRepository;
    this.notesRepository = notesRepository;
    this.noteMemberRepository = noteMemberRepository;
    this.storage = storage;
  }

  async ensureOwner(userId, noteId) {
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });
    return note;
  }

  async ensureCanEdit(userId, noteId) {
    const isOwner = await this.notesRepository.count({
      where: { id: noteId, user: { id: userId } },
    });
    if (isOwner) return;
    const isEditor = await this.noteMemberRepository.count({
      where: {
        note: { id: noteId, user: { banned_at: IsNull() } },
        user: { id: userId },
        role: 'editor',
      },
    });
    if (!isEditor) throw new NotFoundException({ error: 'Nota no encontrada' });
  }

  async process(file, resize, quality) {
    if (!file) throw new BadRequestException({ error: 'Falta la imagen' });
    const source = sharp(file.buffer, { limitInputPixels: MAX_INPUT_PIXELS });
    try {
      const { format } = await source.metadata();
      if (!ALLOWED_FORMATS.has(format)) {
        throw new BadRequestException({ error: 'Formato no permitido. Usá PNG, JPG, WebP o GIF.' });
      }
      return await source
        .clone()
        .rotate()
        .resize(resize)
        .webp({ quality })
        .toBuffer({ resolveWithObject: true });
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException({ error: 'No se pudo leer la imagen' });
    }
  }

  async upload(userId, noteId, file) {
    await this.ensureCanEdit(userId, noteId);
    const full = await this.process(file, { width: FULL_WIDTH, withoutEnlargement: true }, 82);

    const id = randomUUID();
    await this.storage.put(fullKey(id), full.data);
    await this.imagesRepository.save({
      id,
      width: full.info.width,
      height: full.info.height,
      bytes: full.info.size,
      note: { id: noteId },
      user: { id: userId },
    });

    return { id, width: full.info.width, height: full.info.height };
  }

  async read(id, thumb) {
    if (!IMAGE_ID.test(id)) throw new NotFoundException({ error: 'Imagen no encontrada' });
    const buffer = await this.storage.get(thumb ? thumbKey(id) : fullKey(id));
    if (!buffer) throw new NotFoundException({ error: 'Imagen no encontrada' });
    return buffer;
  }

  async setCover(userId, noteId, imageId) {
    const note = await this.ensureOwner(userId, noteId);
    const image = await this.imagesRepository.findOne({
      where: { id: imageId, note: { id: noteId } },
    });
    if (!image) throw new NotFoundException({ error: 'Imagen no encontrada' });
    const full = await this.storage.get(fullKey(imageId));
    if (!full) throw new NotFoundException({ error: 'Imagen no encontrada' });
    const thumb = await sharp(full)
      .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
      .webp({ quality: THUMB_QUALITY })
      .toBuffer();
    await this.storage.put(thumbKey(imageId), thumb);
    await this.notesRepository.update({ id: noteId }, { cover: { id: imageId } });
    if (note.cover && note.cover.id !== imageId) await this.discardCover(note, note.cover.id);
    return { id: image.id, width: image.width, height: image.height };
  }

  async clearCover(userId, noteId) {
    const note = await this.ensureOwner(userId, noteId);
    await this.notesRepository.update({ id: noteId }, { cover: null });
    if (note.cover) await this.discardCover(note, note.cover.id);
    return { ok: true };
  }

  async discardCover(note, imageId) {
    await this.storage.remove(thumbKey(imageId));
    if (note.content?.includes(imageId)) return;
    await this.removeImages([imageId]);
  }

  async removeImages(ids) {
    for (const id of ids) {
      await this.storage.remove(fullKey(id));
      await this.storage.remove(thumbKey(id));
    }
    if (ids.length > 0) await this.imagesRepository.delete(ids);
  }

  async idsForNote(noteId) {
    const rows = await this.imagesRepository.query(`SELECT id FROM note_images WHERE note_id = $1`, [noteId]);
    return rows.map((row) => row.id);
  }

  async sweepUnused(noteId = null) {
    const rows = await this.imagesRepository.query(
      `SELECT i.id
       FROM note_images i
       JOIN notes n ON n.id = i.note_id
       WHERE i.created_at < now() - make_interval(mins => $1)
         AND n.cover_image_id IS DISTINCT FROM i.id
         AND position(i.id IN n.content) = 0
         AND ($2::text IS NULL OR n.id = $2)`,
      [UNUSED_GRACE_MINUTES, noteId],
    );
    await this.removeImages(rows.map((row) => row.id));
  }

  schedulePrune(noteId) {
    clearTimeout(this.pruneTimers.get(noteId));
    const timer = setTimeout(async () => {
      this.pruneTimers.delete(noteId);
      try {
        await this.sweepUnused(noteId);
      } catch (error) {
        this.logger.error(`No se pudieron limpiar las imágenes de ${noteId}: ${error.message}`);
      }
    }, PRUNE_DELAY_MS);
    timer.unref();
    this.pruneTimers.set(noteId, timer);
  }

  async onModuleInit() {
    try {
      await this.sweepUnused();
    } catch (error) {
      this.logger.error(`No se pudieron limpiar las imágenes sin uso: ${error.message}`);
    }
  }

  async setAvatar(userId, file) {
    const avatar = await this.process(file, { width: AVATAR_SIZE, height: AVATAR_SIZE, fit: 'cover' }, AVATAR_QUALITY);
    const user = await this.usersRepository.findOne({ where: { id: userId }, select: ['id', 'avatar_id'] });
    const id = randomUUID();
    await this.storage.put(avatarKey(id), avatar.data);
    await this.usersRepository.update({ id: userId }, { avatar_id: id });
    if (user?.avatar_id) await this.storage.remove(avatarKey(user.avatar_id));
    return { avatar_id: id };
  }

  async clearAvatar(userId) {
    const user = await this.usersRepository.findOne({ where: { id: userId }, select: ['id', 'avatar_id'] });
    await this.usersRepository.update({ id: userId }, { avatar_id: null });
    if (user?.avatar_id) await this.storage.remove(avatarKey(user.avatar_id));
    return { avatar_id: null };
  }

  async readAvatar(id) {
    if (!IMAGE_ID.test(id)) throw new NotFoundException({ error: 'Imagen no encontrada' });
    const buffer = await this.storage.get(avatarKey(id));
    if (!buffer) throw new NotFoundException({ error: 'Imagen no encontrada' });
    return buffer;
  }
}

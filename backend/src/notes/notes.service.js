import { ConflictException, Dependencies, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotesEntity } from './notes.entity';
import { UsersEntity } from '../users/users.entity';
import { NoteMemberEntity } from '../sharing/note-member.entity';
import { NoteVersionEntity } from './note-version.entity';
import { CollabService } from '../collab/collab.service';
import { collaboratorsByNote } from '../sharing/collaborators';
import { ImagesService } from '../images/images.service';
import { randomUUID } from 'crypto';
import { IsNull, LessThan, Like, Not } from 'typeorm';

const TRASH_DAYS = 7;
const TRASH_SWEEP_MS = 60 * 60 * 1000;

const normalizeMarkdown = (value) =>
  (value ?? '').replace(/-{3,}/g, '---').replace(/\s+/g, ' ').trim();

@Injectable()
@Dependencies(
  getRepositoryToken(NotesEntity),
  getRepositoryToken(NoteMemberEntity),
  CollabService,
  getRepositoryToken(NoteVersionEntity),
  ImagesService,
)
export class NotesService {
  logger = new Logger(NotesService.name);

  constructor(notesRepository, noteMemberRepository, collabService, versionsRepository, imagesService) {
    this.imagesService = imagesService;
    this.notesRepository = notesRepository;
    this.noteMemberRepository = noteMemberRepository;
    this.collabService = collabService;
    this.versionsRepository = versionsRepository;
  }
  async allNotesFromUser(userId) {
    const notes = await this.notesRepository.find({
      where: { user: { id: userId } },
      order: { created_at: 'DESC' },
    });
    const collaborators = await collaboratorsByNote(
      this.noteMemberRepository,
      notes.map((note) => note.id),
      userId,
    );
    return notes.map((note) => ({ ...note, collaborators: collaborators.get(note.id) ?? [] }));
  }

  async homeOrder(userId) {
    const user = await this.notesRepository.manager.findOne(UsersEntity, {
      where: { id: userId },
      select: { id: true, home_order: true, home_sizes: true },
    });
    return { ids: user?.home_order ?? [], sizes: user?.home_sizes ?? {} };
  }

  async saveHomeOrder(userId, ids, sizes) {
    const changes = { home_order: [...new Set(ids)] };
    if (sizes) changes.home_sizes = sizes;
    await this.notesRepository.manager.update(UsersEntity, { id: userId }, changes);
    return { ids, sizes };
  }

  async noteIdsFromUser(userId) {
    const own = await this.notesRepository.find({
      where: { user: { id: userId } },
      select: { id: true },
    });
    const memberships = await this.noteMemberRepository.find({
      where: { user: { id: userId }, note: { user: { banned_at: IsNull() } } },
      relations: { note: true },
      select: { id: true, note: { id: true } },
    });
    return [...own, ...memberships.map((member) => member.note).filter(Boolean)].map((note) => note.id);
  }

  async createNote(userId, data) {
    const title = await this.nextAvailableTitle(userId, data.title || 'Titulo');
    return this.notesRepository.save({
      id: randomUUID(),
      title,
      content: data.content,
      is_pinned: data.is_pinned,
      user: { id: userId },
    });
  }

  async nextAvailableTitle(userId, baseTitle) {
    const similar = await this.notesRepository.find({
      where: { user: { id: userId }, title: Like(`${baseTitle}%`) },
      select: { title: true },
    });
    const taken = new Set(similar.map((note) => note.title));

    if (!taken.has(baseTitle)) return baseTitle;

    let number = 2;
    while (taken.has(`${baseTitle} ${number}`)) number++;
    return `${baseTitle} ${number}`;
  }

  async updateNote(userId, noteId, data) {
    try {
      await this.notesRepository.update(
        { id: noteId, user: { id: userId } },
        {
          title: data.title,
          content: data.content,
          description: data.description,
          is_pinned: data.is_pinned,
        },
      );
    } catch (error) {
      if (error.code === '23505')
        throw new ConflictException({ error: 'Ya tenés una nota con ese título' });
      throw error;
    }
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });
    if (data.content !== undefined) this.imagesService.schedulePrune(noteId);
    if (data.title !== undefined && !this.collabService.hasLiveDocument(noteId))
      await this.collabService.replaceNoteTitle(noteId, data.title);
    return note;
  }

  async updateContent(userId, noteId, content) {
    const isOwner = await this.notesRepository.count({
      where: { id: noteId, user: { id: userId } },
    });
    const isCollaborator = isOwner
      ? 0
      : await this.noteMemberRepository.count({
          where: {
            note: { id: noteId, user: { banned_at: IsNull() } },
            user: { id: userId },
            role: 'editor',
          },
        });
    if (!isOwner && !isCollaborator)
      throw new NotFoundException({ error: 'Nota no encontrada' });

    await this.notesRepository.update({ id: noteId }, { content });
    this.imagesService.schedulePrune(noteId);
    if (!this.collabService.hasLiveDocument(noteId))
      await this.collabService.replaceNoteMarkdown(noteId, content);
    return { ok: true };
  }

  async personalNotesFromUser(userId) {
    return this.notesRepository
      .createQueryBuilder('note')
      .where('"note"."user_id" = :userId', { userId })
      .andWhere('"note"."deleted_at" IS NULL')
      .andWhere(
        'NOT EXISTS (SELECT 1 FROM "note_members" m WHERE m."note_id" = "note"."id")',
      )
      .orderBy('"note"."created_at"', 'DESC')
      .getMany();
  }

  async personalNoteFromUser(userId, noteId) {
    return this.notesRepository
      .createQueryBuilder('note')
      .where('"note"."id" = :noteId', { noteId })
      .andWhere('"note"."user_id" = :userId', { userId })
      .andWhere('"note"."deleted_at" IS NULL')
      .andWhere(
        'NOT EXISTS (SELECT 1 FROM "note_members" m WHERE m."note_id" = "note"."id")',
      )
      .getOne();
  }

  async replaceContentWithSnapshot(userId, noteId, content, batchId = null) {
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });

    const members = await this.noteMemberRepository.count({
      where: { note: { id: noteId } },
    });
    if (members > 0)
      throw new ConflictException({ error: 'La nota tiene colaboradores' });

    await this.versionsRepository.save({
      id: randomUUID(),
      content: note.content,
      applied_content: content,
      batch_id: batchId,
      note: { id: noteId },
    });
    await this.collabService.replaceNoteMarkdown(noteId, content);
    await this.notesRepository.update({ id: noteId }, { content });
    return { ok: true };
  }

  async undoBatch(userId, noteId, batchId) {
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });

    const members = await this.noteMemberRepository.count({
      where: { note: { id: noteId } },
    });
    if (members > 0)
      throw new ConflictException({ error: 'La nota tiene colaboradores' });

    const versions = await this.versionsRepository.find({
      where: { note: { id: noteId } },
      order: { created_at: 'ASC' },
    });
    const batch = versions.filter((version) => version.batch_id === batchId);
    if (batch.length === 0)
      throw new NotFoundException({ error: 'No hay nada para deshacer en esa nota' });

    const last = versions[versions.length - 1];
    if (last.batch_id !== batchId)
      throw new ConflictException({ error: 'Esa nota tuvo cambios posteriores' });
    if (normalizeMarkdown(note.content) !== normalizeMarkdown(last.applied_content))
      throw new ConflictException({ error: 'Editaste esa nota después del cambio' });

    await this.collabService.replaceNoteMarkdown(noteId, batch[0].content);
    await this.notesRepository.update({ id: noteId }, { content: batch[0].content });
    await this.versionsRepository.delete(batch.map((version) => version.id));
    return { ok: true };
  }

  async restoreLastSnapshot(userId, noteId) {
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });

    const version = await this.versionsRepository.findOne({
      where: { note: { id: noteId } },
      order: { created_at: 'DESC' },
    });
    if (!version)
      throw new NotFoundException({ error: 'No hay versiones anteriores para restaurar' });

    await this.collabService.replaceNoteMarkdown(noteId, version.content);
    await this.notesRepository.update({ id: noteId }, { content: version.content });
    await this.versionsRepository.delete({ id: version.id });
    return { ok: true };
  }

  async deleteNote(userId, noteId) {
    const result = await this.notesRepository.softDelete({
      id: noteId,
      user: { id: userId },
    });
    if (result.affected === 0)
      throw new NotFoundException({ error: 'Nota no encontrada' });

    this.collabService.disconnectNote(noteId);
    return { delete: true };
  }

  async allNotesInTrash(userId) {
    return this.notesRepository.find({
      where: { user: { id: userId }, deleted_at: Not(IsNull()) },
      withDeleted: true,
      order: { deleted_at: 'DESC' },
    });
  }

  async restoreNote(userId, noteId) {
    const result = await this.notesRepository.restore({
      id: noteId,
      user: { id: userId },
      deleted_at: Not(IsNull()),
    });
    if (result.affected === 0)
      throw new NotFoundException({ error: 'Nota no encontrada' });

    return this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
  }

  async permanentDeleteNote(userId, noteId) {
    const imageIds = await this.imagesService.idsForNote(noteId);
    const result = await this.notesRepository.delete({
      id: noteId,
      user: { id: userId },
      deleted_at: Not(IsNull()),
    });
    if (result.affected === 0)
      throw new NotFoundException({ error: 'Nota no encontrada' });

    await this.imagesService.removeImages(imageIds);
    return { delete: true };
  }

  async purgeExpiredTrash() {
    const cutoff = new Date(Date.now() - TRASH_DAYS * 24 * 60 * 60 * 1000);
    const expired = await this.notesRepository.find({
      where: { deleted_at: LessThan(cutoff) },
      withDeleted: true,
      select: { id: true },
    });
    for (const { id } of expired) {
      const imageIds = await this.imagesService.idsForNote(id);
      await this.notesRepository.delete({ id });
      await this.imagesService.removeImages(imageIds);
    }
    return expired.length;
  }

  async sweepTrash() {
    try {
      const removed = await this.purgeExpiredTrash();
      if (removed > 0) this.logger.log(`Se eliminaron ${removed} notas de la papelera con más de ${TRASH_DAYS} días`);
    } catch (error) {
      this.logger.error(`No se pudo vaciar la papelera: ${error.message}`);
    }
  }

  onModuleInit() {
    this.sweepTrash();
    this.trashTimer = setInterval(() => this.sweepTrash(), TRASH_SWEEP_MS);
    this.trashTimer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.trashTimer);
  }
}

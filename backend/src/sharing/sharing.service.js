import { Dependencies, Injectable, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac, randomUUID } from 'crypto';
import { NotesEntity } from '../notes/notes.entity';
import { CollabService } from '../collab/collab.service';
import { ShareLinkEntity } from './share-link.entity';
import { NoteMemberEntity } from './note-member.entity';
import { NoteBanEntity } from './note-ban.entity';
import { NoteJoinRequestEntity } from './note-join-request.entity';
import { collaboratorsByNote, publicUser } from './collaborators';

@Injectable()
@Dependencies(
  getRepositoryToken(NotesEntity),
  getRepositoryToken(ShareLinkEntity),
  getRepositoryToken(NoteMemberEntity),
  getRepositoryToken(NoteBanEntity),
  getRepositoryToken(NoteJoinRequestEntity),
  CollabService,
  ConfigService,
)
export class SharingService {
  constructor(notesRepository, shareLinkRepository, noteMemberRepository, noteBanRepository, joinRequestRepository, collabService, configService) {
    this.notesRepository = notesRepository;
    this.shareLinkRepository = shareLinkRepository;
    this.noteMemberRepository = noteMemberRepository;
    this.noteBanRepository = noteBanRepository;
    this.joinRequestRepository = joinRequestRepository;
    this.collabService = collabService;
    this.configService = configService;
  }

  tokenFor(linkId) {
    return createHmac('sha256', this.configService.get('JWT_SECRET'))
      .update(`share-link:${linkId}`)
      .digest('base64url');
  }

  calcHash(token) {
    return createHash('sha256').update(token).digest('hex');
  }

  async ensureOwner(userId, noteId) {
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });
    return note;
  }

  async createLink(userId, noteId, role) {
    await this.ensureOwner(userId, noteId);

    const current = await this.shareLinkRepository.findOne({
      where: { note: { id: noteId }, role, revoked_at: IsNull() },
    });
    if (current) {
      const token = this.tokenFor(current.id);
      if (this.calcHash(token) === current.token_hash) return { token, role };
      await this.shareLinkRepository.update({ id: current.id }, { revoked_at: new Date() });
    }

    const id = randomUUID();
    const token = this.tokenFor(id);
    await this.shareLinkRepository.save({
      id,
      token_hash: this.calcHash(token),
      role,
      note: { id: noteId },
    });

    return { token, role };
  }

  async revokeLink(userId, noteId) {
    await this.ensureOwner(userId, noteId);

    await this.shareLinkRepository.update(
      { note: { id: noteId }, revoked_at: IsNull() },
      { revoked_at: new Date() },
    );

    return { ok: true };
  }

  async publicNote(token) {
    const link = await this.shareLinkRepository.findOne({
      select: {
        id: true,
        role: true,
        note: { id: true, title: true, content: true },
      },
      where: {
        token_hash: this.calcHash(token),
        revoked_at: IsNull(),
        note: { user: { banned_at: IsNull() } },
      },
      relations: { note: true },
    });
    if (!link || !link.note || link.role !== 'lector')
      throw new NotFoundException({ error: 'Enlace no válido' });

    return { title: link.note.title, content: link.note.content };
  }

  async join(userId, token) {
    const link = await this.shareLinkRepository.findOne({
      where: { token_hash: this.calcHash(token), revoked_at: IsNull() },
      relations: { note: { user: true } },
    });
    if (!link || !link.note || link.note.user.banned_at)
      throw new NotFoundException({ error: 'Enlace no válido' });

    const note = link.note;
    if (note.user.id === userId) return { noteId: note.id };

    const banned = await this.noteBanRepository.findOne({
      where: { note: { id: note.id }, user: { id: userId } },
    });
    if (banned) {
      const pending = await this.joinRequestRepository.findOne({
        where: { note: { id: note.id }, user: { id: userId } },
      });
      if (!pending) {
        await this.joinRequestRepository.save({
          id: randomUUID(),
          role: link.role,
          note: { id: note.id },
          user: { id: userId },
        });
      }
      return { pending: true };
    }

    const existing = await this.noteMemberRepository.findOne({
      where: { note: { id: note.id }, user: { id: userId } },
    });
    if (!existing) {
      await this.noteMemberRepository.save({
        id: randomUUID(),
        role: link.role,
        note: { id: note.id },
        user: { id: userId },
      });
    }

    return { noteId: note.id };
  }

  async sharedNotes(userId) {
    const members = await this.noteMemberRepository.find({
      select: {
        id: true,
        role: true,
        note: {
          id: true,
          title: true,
          content: true,
          is_pinned: true,
          created_at: true,
          updated_at: true,
          deleted_at: true,
          user: { id: true, name: true, avatar_id: true },
        },
      },
      where: { user: { id: userId }, note: { user: { banned_at: IsNull() } } },
      relations: { note: { user: true } },
    });
    const shared = members.filter((member) => member.note);
    const others = await collaboratorsByNote(
      this.noteMemberRepository,
      shared.map((member) => member.note.id),
      userId,
    );
    return shared.map(({ note: { user: owner, ...note }, role }) => ({
      ...note,
      shared_role: role,
      collaborators: [publicUser(owner), ...(others.get(note.id) ?? [])],
    }));
  }

  async listMembers(ownerId, noteId) {
    await this.ensureOwner(ownerId, noteId);

    const members = await this.noteMemberRepository.find({
      where: { note: { id: noteId } },
      relations: { user: true },
    });
    return members.map((member) => ({
      user_id: member.user.id,
      name: member.user.name,
      avatar_id: member.user.avatar_id,
      email: member.user.email,
      role: member.role,
    }));
  }

  async listRequests(ownerId, noteId) {
    await this.ensureOwner(ownerId, noteId);

    const requests = await this.joinRequestRepository.find({
      where: { note: { id: noteId } },
      relations: { user: true },
      order: { created_at: 'ASC' },
    });
    return requests.map((request) => ({
      user_id: request.user.id,
      name: request.user.name,
      avatar_id: request.user.avatar_id,
      email: request.user.email,
      role: request.role,
    }));
  }

  async acceptRequest(ownerId, noteId, requesterId) {
    await this.ensureOwner(ownerId, noteId);

    const request = await this.joinRequestRepository.findOne({
      where: { note: { id: noteId }, user: { id: requesterId } },
    });
    if (!request) throw new NotFoundException({ error: 'Solicitud no encontrada' });

    await this.noteBanRepository.delete({ note: { id: noteId }, user: { id: requesterId } });
    await this.joinRequestRepository.delete({ id: request.id });
    await this.noteMemberRepository.save({
      id: randomUUID(),
      role: request.role,
      note: { id: noteId },
      user: { id: requesterId },
    });

    return { ok: true };
  }

  async rejectRequest(ownerId, noteId, requesterId) {
    await this.ensureOwner(ownerId, noteId);

    const request = await this.joinRequestRepository.findOne({
      where: { note: { id: noteId }, user: { id: requesterId } },
    });
    if (!request) throw new NotFoundException({ error: 'Solicitud no encontrada' });

    await this.joinRequestRepository.delete({ id: request.id });
    return { ok: true };
  }

  async leaveNote(userId, noteId) {
    const member = await this.noteMemberRepository.findOne({
      where: { note: { id: noteId }, user: { id: userId } },
    });
    if (!member) throw new NotFoundException({ error: 'Nota no encontrada' });

    await this.noteMemberRepository.delete({ id: member.id });
    this.collabService.disconnectUser(noteId, userId);

    return { ok: true };
  }

  async removeMember(ownerId, noteId, memberUserId) {
    await this.ensureOwner(ownerId, noteId);

    const member = await this.noteMemberRepository.findOne({
      where: { note: { id: noteId }, user: { id: memberUserId } },
    });
    if (!member) throw new NotFoundException({ error: 'Miembro no encontrado' });

    await this.noteMemberRepository.delete({ id: member.id });
    await this.noteBanRepository.save({
      id: randomUUID(),
      note: { id: noteId },
      user: { id: memberUserId },
    });
    this.collabService.disconnectUser(noteId, memberUserId);

    return { ok: true };
  }
}

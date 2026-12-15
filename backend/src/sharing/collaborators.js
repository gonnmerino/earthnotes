import { In } from 'typeorm';

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  avatar_id: user.avatar_id,
});

export async function collaboratorsByNote(memberRepository, noteIds, exceptUserId) {
  const byNote = new Map();
  if (noteIds.length === 0) return byNote;

  const members = await memberRepository.find({
    select: {
      id: true,
      note: { id: true },
      user: { id: true, name: true, avatar_id: true },
    },
    where: { note: { id: In(noteIds) } },
    relations: { note: true, user: true },
    order: { created_at: 'ASC' },
  });

  for (const member of members) {
    if (!member.note || !member.user || member.user.id === exceptUserId) continue;
    const list = byNote.get(member.note.id) ?? [];
    list.push(publicUser(member.user));
    byNote.set(member.note.id, list);
  }
  return byNote;
}

export { publicUser };

import { EntitySchema } from 'typeorm';

export const NoteJoinRequestEntity = new EntitySchema({
  name: 'NoteJoinRequest',
  tableName: 'note_join_requests',
  columns: {
    id: {
      type: 'text',
      primary: true,
    },
    role: {
      type: 'text',
    },
    created_at: {
      type: 'timestamptz',
      createDate: true,
    },
  },
  relations: {
    note: {
      type: 'many-to-one',
      target: 'Note',
      joinColumn: { name: 'note_id' },
      onDelete: 'CASCADE',
      nullable: false,
    },
    user: {
      type: 'many-to-one',
      target: 'User',
      joinColumn: { name: 'user_id' },
      onDelete: 'CASCADE',
      nullable: false,
    },
  },
  indices: [
    {
      name: 'UQ_note_join_requests_note_user',
      columns: ['note', 'user'],
      unique: true,
    },
  ],
});

import { EntitySchema } from 'typeorm';

export const NoteBanEntity = new EntitySchema({
  name: 'NoteBan',
  tableName: 'note_bans',
  columns: {
    id: {
      type: 'text',
      primary: true,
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
      name: 'UQ_note_bans_note_user',
      columns: ['note', 'user'],
      unique: true,
    },
  ],
});

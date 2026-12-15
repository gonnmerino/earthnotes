import { EntitySchema } from 'typeorm';

export const NoteImageEntity = new EntitySchema({
  name: 'NoteImage',
  tableName: 'note_images',
  columns: {
    id: {
      type: 'text',
      primary: true,
    },
    width: {
      type: 'int',
    },
    height: {
      type: 'int',
    },
    bytes: {
      type: 'int',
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
});

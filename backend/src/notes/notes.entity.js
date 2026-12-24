import { EntitySchema } from 'typeorm';

export const NotesEntity = new EntitySchema({
  name: 'Note',
  tableName: 'notes',
  columns: {
    id: {
      type: 'text',
      primary: true,
    },
    title: {
      type: 'text',
    },
    content: {
      type: 'text',
    },
    description: {
      type: 'text',
      nullable: true,
    },
    is_pinned: {
      type: 'boolean',
      default: false,
    },
    // Artista elegido para la nota: { name } (el reproductor busca canciones por nombre)
    artist: {
      type: 'jsonb',
      nullable: true,
    },
    ydoc_state: {
      type: 'bytea',
      nullable: true,
      select: false,
    },
    created_at: {
      type: 'timestamptz',
      createDate: true,
    },
    updated_at: {
      type: 'timestamptz',
      updateDate: true,
    },
    deleted_at: {
      type: 'timestamptz',
      deleteDate: true,
    },
  },
  relations: {
    user: {
      type: 'many-to-one',
      target: 'User',
      joinColumn: { name: 'user_id' },
      onDelete: 'CASCADE',
      nullable: false,
    },
    cover: {
      type: 'many-to-one',
      target: 'NoteImage',
      joinColumn: { name: 'cover_image_id' },
      onDelete: 'SET NULL',
      nullable: true,
      eager: true,
    },
  },
  indices: [
    {
      name: 'UQ_notes_user_title_active',
      columns: ['user', 'title'],
      unique: true,
      where: '"deleted_at" IS NULL',
    },
  ],
});

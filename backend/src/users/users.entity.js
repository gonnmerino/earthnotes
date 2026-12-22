import { EntitySchema } from 'typeorm';

export const UsersEntity = new EntitySchema({
  name: 'User',
  tableName: 'users',
  columns: {
    id: {
      type: 'text',
      primary: true,
    },
    name: {
      type: 'text',
    },
    email: {
      type: 'text',
      unique: true,
      nullable: true,
    },
    password_hash: {
      type: 'text',
      select: false,
      nullable: true,
    },
    role: {
      type: 'text',
      default: 'user',
    },
    avatar_id: {
      type: 'text',
      nullable: true,
    },
    banned_at: {
      type: 'timestamptz',
      nullable: true,
    },
    // Orden que el usuario eligió en la pantalla Hoy (ids de notas)
    home_order: {
      type: 'jsonb',
      nullable: true,
      select: false,
    },
    // Tamaño de cada nota en Hoy (alto en px: { [noteId]: 240 })
    home_sizes: {
      type: 'jsonb',
      nullable: true,
      select: false,
    },
  },
});

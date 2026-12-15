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
    },
    password_hash: {
      type: 'text',
      select: false,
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
  },
});

import { EntitySchema } from 'typeorm';

// Vínculo de un usuario con su Google Calendar. Una fila por usuario.
export const GoogleCalendarLinkEntity = new EntitySchema({
  name: 'GoogleCalendarLink',
  tableName: 'google_calendar_links',
  columns: {
    id: { type: 'text', primary: true },
    // Refresh token de Google, cifrado (ver google-calendar.crypto.js)
    refresh_token_enc: { type: 'text' },
    last_synced_at: { type: 'timestamptz', nullable: true },
    last_error: { type: 'text', nullable: true },
    created_at: { type: 'timestamptz', createDate: true },
  },
  relations: {
    user: {
      type: 'one-to-one',
      target: 'User',
      joinColumn: { name: 'user_id' },
      onDelete: 'CASCADE',
      nullable: false,
    },
  },
});

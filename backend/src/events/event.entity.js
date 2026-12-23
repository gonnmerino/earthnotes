import { EntitySchema } from 'typeorm';

export const EventEntity = new EntitySchema({
  name: 'Event',
  tableName: 'events',
  columns: {
    id: { type: 'text', primary: true },
    title: { type: 'text' },
    date: { type: 'date' },
    time: { type: 'text', nullable: true },
    period: { type: 'text', nullable: true },
    // Duración en minutos (solo eventos con hora). Null = 1 hora por defecto
    duration_min: { type: 'integer', nullable: true },
    batch_id: { type: 'text', nullable: true },
    // Id del evento en Google Calendar, si está sincronizado
    google_event_id: { type: 'text', nullable: true },
    // Calendario de Google de donde viene el evento (null = calendario principal)
    google_calendar_id: { type: 'text', nullable: true },
    created_at: { type: 'timestamptz', createDate: true },
  },
  relations: {
    user: {
      type: 'many-to-one',
      target: 'User',
      joinColumn: { name: 'user_id' },
      onDelete: 'CASCADE',
      nullable: false,
    },
  },
});

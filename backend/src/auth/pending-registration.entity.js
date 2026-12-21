import { EntitySchema } from 'typeorm';

// Registro con contraseña a la espera de confirmar el email.
// El usuario real solo se crea cuando el código es correcto.
export const PendingRegistrationEntity = new EntitySchema({
  name: 'PendingRegistration',
  tableName: 'pending_registrations',
  columns: {
    email: { type: 'text', primary: true },
    name: { type: 'text' },
    password_hash: { type: 'text' },
    code_hash: { type: 'text' },
    attempts: { type: 'int', default: 0 },
    last_sent_at: { type: 'timestamptz' },
    expires_at: { type: 'timestamptz' },
  },
});

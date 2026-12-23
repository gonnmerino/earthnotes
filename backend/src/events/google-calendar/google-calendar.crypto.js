import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

// La clave sale de JWT_SECRET. Si el secreto cambia, los vínculos guardados dejan de descifrarse
// y el usuario tiene que volver a conectar Google Calendar.
const key = () =>
  createHash('sha256').update(`google-calendar:${process.env.JWT_SECRET}`).digest();

export function encryptToken(plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64')).join('.');
}

export function decryptToken(payload) {
  const [iv, tag, data] = payload.split('.').map((part) => Buffer.from(part, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';

const logger = new Logger('Mail');

@Injectable()
export class MailService {
  constructor() {
    this.transporter = null;
  }

  isConfigured() {
    return Boolean(process.env.SMTP_HOST);
  }

  getTransporter() {
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        // 465 usa TLS directo; 587 usa STARTTLS
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });
    }
    return this.transporter;
  }

  async sendVerificationCode(email, code) {
    if (!this.isConfigured()) {
      // Solo en desarrollo: sin SMTP el código se muestra en la consola del backend
      if (process.env.NODE_ENV === 'production') {
        throw new InternalServerErrorException({
          error: 'El envío de emails no está configurado',
        });
      }
      logger.warn(`SMTP sin configurar. Código para ${email}: ${code}`);
      return;
    }

    try {
      await this.getTransporter().sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: `${code} es tu código de verificación`,
        text:
          `Tu código de verificación es ${code}.\n\n` +
          `Vence en 15 minutos. Si no creaste una cuenta, ignorá este mensaje.`,
        html:
          `<p>Tu código de verificación es:</p>` +
          `<p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p>` +
          `<p>Vence en 15 minutos. Si no creaste una cuenta, ignorá este mensaje.</p>`,
      });
    } catch (err) {
      logger.error(`No se pudo enviar el email: ${err.message}`);
      throw new InternalServerErrorException({
        error: 'No pudimos enviar el código. Intentá de nuevo.',
      });
    }
  }
}

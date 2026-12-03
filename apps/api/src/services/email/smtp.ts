import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../../config/index.js';
import type { EmailProvider, OutgoingEmail } from './types.js';

/**
 * Provider SMTP generico. Funziona con qualunque provider (SMTP aziendale,
 * servizio transazionale con endpoint SMTP, ecc.) tramite le variabili SMTP_*.
 */
export class SmtpEmailProvider implements EmailProvider {
  readonly name = 'smtp';
  private readonly transporter: Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT ?? 587,
      secure: config.SMTP_SECURE ?? false,
      auth:
        config.SMTP_USER && config.SMTP_PASS
          ? { user: config.SMTP_USER, pass: config.SMTP_PASS }
          : undefined,
    });
  }

  async send(email: OutgoingEmail): Promise<void> {
    await this.transporter.sendMail({
      from: `"${config.MAIL_FROM_NAME}" <${config.MAIL_FROM}>`,
      to: email.to,
      subject: email.subject,
      text: email.text,
      html: email.html,
    });
  }
}

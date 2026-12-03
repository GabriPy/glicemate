import type { EmailProvider, OutgoingEmail } from './types.js';

/**
 * Provider di sviluppo: scrive le email nei log invece di inviarle.
 * Utile per testare i flussi di verifica/reset senza un server SMTP reale.
 */
export class ConsoleEmailProvider implements EmailProvider {
  readonly name = 'console';

  async send(email: OutgoingEmail): Promise<void> {
    // eslint-disable-next-line no-console
    console.log(
      `\n[email:console] A: ${email.to}\n[email:console] Oggetto: ${email.subject}\n${email.text}\n`,
    );
  }
}

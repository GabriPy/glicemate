export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Interfaccia del provider email. L'unico punto in cui i dati lasciano il
 * sistema verso un servizio terzo e' qui: qualunque provider (console, SMTP,
 * servizio transazionale) deve implementare questa interfaccia.
 */
export interface EmailProvider {
  readonly name: string;
  send(email: OutgoingEmail): Promise<void>;
}

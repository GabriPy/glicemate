import { relations } from 'drizzle-orm';
import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

/**
 * Tipi di documento/trattamento soggetti a consenso.
 * - "terms" e "privacy": documenti contrattuali/informativi.
 * - "health": consenso ESPLICITO al trattamento dei dati relativi alla salute
 *   (art. 9 GDPR). Separato dagli altri: non viene mai raggruppato.
 */
export const CONSENT_TYPES = ['terms', 'privacy', 'health'] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

/**
 * Registro dei consensi con versioning: conserviamo versione, data di
 * accettazione e IP, cosi' e' dimostrabile QUALE versione e' stata accettata
 * e QUANDO. Necessario per il GDPR.
 *
 * Storico concessioni/revoche: ogni concessione e' una riga; la revoca ne
 * valorizza `revokedAt` senza cancellare la riga, cosi' resta tracciabile sia
 * il momento della concessione sia quello della revoca. Una nuova concessione
 * dopo una revoca crea una NUOVA riga.
 */
export const consentRecords = pgTable(
  'consent_records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').$type<ConsentType>().notNull(),
    version: text('version').notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Valorizzato al momento della revoca (per il consenso sanitario).
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    ipAddress: text('ip_address'),
  },
  (table) => ({
    userTypeIdx: index('consent_user_type_idx').on(table.userId, table.type),
  }),
);

export const consentRecordsRelations = relations(
  consentRecords,
  ({ one }) => ({
    user: one(users, {
      fields: [consentRecords.userId],
      references: [users.id],
    }),
  }),
);

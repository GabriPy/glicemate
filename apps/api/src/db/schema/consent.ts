import { relations } from 'drizzle-orm';
import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

/** Tipi di documento soggetti a consenso. */
export const CONSENT_TYPES = ['terms', 'privacy'] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

/**
 * Registro dei consensi con versioning: conserviamo versione, data di
 * accettazione e IP, cosi' e' dimostrabile QUALE versione e' stata accettata
 * e QUANDO. Necessario per il GDPR.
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

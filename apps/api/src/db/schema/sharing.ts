import { relations } from 'drizzle-orm';
import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

/**
 * Condivisione in sola lettura con un caregiver.
 *
 * Il proprietario invita un indirizzo email; al momento dell'accettazione
 * l'utente (che deve avere un account) viene collegato come caregiver.
 * Salviamo solo l'hash del token d'invito (mai il token in chiaro).
 */
export const caregiverShares = pgTable(
  'caregiver_shares',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    // Chi condivide i propri dati (proprietario).
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    // Chi riceve l'accesso in sola lettura (valorizzato dopo l'accettazione).
    caregiverUserId: uuid('caregiver_user_id').references(() => users.id, {
      onDelete: 'cascade',
    }),

    invitedEmail: text('invited_email').notNull(),
    tokenHash: text('token_hash').notNull(),
    // pending | accepted | revoked
    status: text('status').notNull().default('pending'),

    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    tokenHashUnique: uniqueIndex('caregiver_shares_token_hash_unique').on(
      table.tokenHash,
    ),
    ownerIdx: index('caregiver_shares_owner_idx').on(table.ownerUserId),
    caregiverIdx: index('caregiver_shares_caregiver_idx').on(
      table.caregiverUserId,
    ),
  }),
);

export const caregiverSharesRelations = relations(caregiverShares, ({ one }) => ({
  owner: one(users, {
    fields: [caregiverShares.ownerUserId],
    references: [users.id],
    relationName: 'shareOwner',
  }),
  caregiver: one(users, {
    fields: [caregiverShares.caregiverUserId],
    references: [users.id],
    relationName: 'shareCaregiver',
  }),
}));

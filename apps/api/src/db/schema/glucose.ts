import { desc, relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

/**
 * Credenziali del provider glicemico (Gluroo/Nightscout) di un utente.
 * Le credenziali sono cifrate a riposo con AES-256-GCM (vedi lib/crypto.ts):
 * nel database non finisce mai nulla in chiaro.
 */
export const glurooAccounts = pgTable('gluroo_accounts', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),

  baseUrl: text('base_url').notNull(),
  credentialsEncrypted: text('credentials_encrypted').notNull(),

  enabled: boolean('enabled').notNull().default(true),

  lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
  // 'ok' | 'error' | null (mai sincronizzato)
  lastSyncStatus: text('last_sync_status'),
  lastSyncError: text('last_sync_error'),

  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Cache locale delle letture glicemiche (unita' canonica: mg/dL).
 * Sincronizzata dal provider; la chiave (userId, measuredAt) evita duplicati.
 */
export const glucoseReadings = pgTable(
  'glucose_readings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    valueMgdl: integer('value_mgdl').notNull(),
    trend: text('trend'),

    measuredAt: timestamp('measured_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userMeasuredUnique: uniqueIndex('glucose_readings_user_measured_unique').on(
      table.userId,
      table.measuredAt,
    ),
    userMeasuredIdx: index('glucose_readings_user_measured_idx').on(
      table.userId,
      desc(table.measuredAt),
    ),
  }),
);

export const glurooAccountsRelations = relations(glurooAccounts, ({ one }) => ({
  user: one(users, {
    fields: [glurooAccounts.userId],
    references: [users.id],
  }),
}));

export const glucoseReadingsRelations = relations(glucoseReadings, ({ one }) => ({
  user: one(users, {
    fields: [glucoseReadings.userId],
    references: [users.id],
  }),
}));

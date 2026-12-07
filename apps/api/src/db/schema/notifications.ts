import { relations } from 'drizzle-orm';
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
 * Sottoscrizioni Web Push per utente (una per dispositivo/browser).
 * `endpoint` e' univoco: identifica il dispositivo presso il push service.
 * Le chiavi p256dh/auth servono a cifrare il payload della notifica.
 */
export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    userAgent: text('user_agent'),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  },
  (table) => ({
    endpointUnique: uniqueIndex('push_subscriptions_endpoint_unique').on(
      table.endpoint,
    ),
    userIdx: index('push_subscriptions_user_idx').on(table.userId),
  }),
);

export const pushSubscriptionsRelations = relations(
  pushSubscriptions,
  ({ one }) => ({
    user: one(users, {
      fields: [pushSubscriptions.userId],
      references: [users.id],
    }),
  }),
);

/**
 * Storico degli avvisi glicemici. Non contiene valori glicemici ne' dati
 * sanitari: solo canale, esito e timestamp, per trasparenza e debug.
 */
export const alertLogs = pgTable(
  'alert_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull().default('glucose_alert'),
    pushSent: integer('push_sent').notNull().default(0),
    emailSent: boolean('email_sent').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userIdx: index('alert_logs_user_idx').on(table.userId),
    createdIdx: index('alert_logs_created_idx').on(table.createdAt),
  }),
);

export const alertLogsRelations = relations(alertLogs, ({ one }) => ({
  user: one(users, {
    fields: [alertLogs.userId],
    references: [users.id],
  }),
}));

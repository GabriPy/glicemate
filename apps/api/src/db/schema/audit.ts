import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

/**
 * Log di audit delle azioni rilevanti per la sicurezza e la privacy
 * (login, accessi ai dati condivisi, modifiche ai consensi, ecc.).
 *
 * ATTENZIONE: qui NON vanno mai dati sanitari ne' segreti. Solo metadati
 * tecnici e azioni.
 */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    // Chi compie l'azione (puo' essere null per eventi anonimi come login fail).
    actorUserId: uuid('actor_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    // Su chi/che cosa ricade l'azione (es. i dati di un altro utente).
    targetUserId: uuid('target_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),

    action: text('action').notNull(),
    resource: text('resource'),
    resourceId: text('resource_id'),

    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    metadata: jsonb('metadata'),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    actorIdx: index('audit_actor_idx').on(table.actorUserId),
    actionIdx: index('audit_action_idx').on(table.action),
    createdIdx: index('audit_created_idx').on(table.createdAt),
  }),
);

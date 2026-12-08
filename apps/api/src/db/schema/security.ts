import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Segnalazioni di sicurezza inviate dal form pubblico. Non contengono dati
 * sanitari per costruzione, ma possono contenere dati personali del reporter
 * (email, nome, IP): retention breve e accesso solo al Titolare.
 */
export const securityReports = pgTable(
  'security_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reporterName: text('reporter_name'),
    reporterEmail: text('reporter_email').notNull(),
    category: text('category').notNull().default('other'),
    subject: text('subject').notNull(),
    description: text('description').notNull(),
    affectedUrl: text('affected_url'),
    steps: text('steps'),
    status: text('status').notNull().default('new'),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    createdIdx: index('security_reports_created_idx').on(table.createdAt),
    statusIdx: index('security_reports_status_idx').on(table.status),
  }),
);

import { desc, relations } from 'drizzle-orm';
import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

/** Tipo di dispositivo tracciato. */
export const deviceKindEnum = pgEnum('device_kind', ['sensor', 'pen']);

/**
 * Storico dispositivi per utente: sensori (durata di utilizzo) e penne di
 * insulina (vita utile dopo l'apertura). `expiresAt` non e' memorizzato: e'
 * sempre derivato da startedAt + durationDays, cosi' resta modificabile.
 */
export const devices = pgTable(
  'devices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    kind: deviceKindEnum('kind').notNull(),
    label: text('label'),

    // Per un sensore: data di applicazione. Per una penna: data di apertura.
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    // Giorni di durata (usura sensore / vita utile penna aperta).
    durationDays: integer('duration_days').notNull(),

    // Valorizzato quando l'utente rimuove/esaurisce il dispositivo.
    endedAt: timestamp('ended_at', { withTimezone: true }),
    note: text('note'),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userStartedIdx: index('devices_user_started_idx').on(
      table.userId,
      desc(table.startedAt),
    ),
  }),
);

export const devicesRelations = relations(devices, ({ one }) => ({
  user: one(users, { fields: [devices.userId], references: [users.id] }),
}));

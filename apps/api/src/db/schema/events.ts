import { desc, relations } from 'drizzle-orm';
import {
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

/** Tipo di dose di insulina. */
export const insulinKindEnum = pgEnum('insulin_kind', [
  'bolus',
  'basal',
  'correction',
  'other',
]);

/** Dosi di insulina registrate manualmente dall'utente (unita'). */
export const insulinDoses = pgTable(
  'insulin_doses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    units: doublePrecision('units').notNull(),
    kind: insulinKindEnum('kind').notNull().default('bolus'),
    note: text('note'),

    takenAt: timestamp('taken_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userTakenIdx: index('insulin_doses_user_taken_idx').on(
      table.userId,
      desc(table.takenAt),
    ),
  }),
);

/** Carboidrati assunti (grammi). */
export const carbEntries = pgTable(
  'carb_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    grams: integer('grams').notNull(),
    note: text('note'),

    takenAt: timestamp('taken_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userTakenIdx: index('carb_entries_user_taken_idx').on(
      table.userId,
      desc(table.takenAt),
    ),
  }),
);

/** Note libere dell'utente (testo, senza dati strutturati). */
export const notes = pgTable(
  'notes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    text: text('text').notNull(),

    takenAt: timestamp('taken_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userTakenIdx: index('notes_user_taken_idx').on(
      table.userId,
      desc(table.takenAt),
    ),
  }),
);

export const insulinDosesRelations = relations(insulinDoses, ({ one }) => ({
  user: one(users, { fields: [insulinDoses.userId], references: [users.id] }),
}));

export const carbEntriesRelations = relations(carbEntries, ({ one }) => ({
  user: one(users, { fields: [carbEntries.userId], references: [users.id] }),
}));

export const notesRelations = relations(notes, ({ one }) => ({
  user: one(users, { fields: [notes.userId], references: [users.id] }),
}));

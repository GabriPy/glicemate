import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

/** Unita' di visualizzazione della glicemia. mg/dL e' l'unita' canonica. */
export const glucoseUnitEnum = pgEnum('glucose_unit', ['mg_dl', 'mmol_l']);

/** Tema dell'interfaccia. */
export const themeEnum = pgEnum('theme', ['light', 'dark', 'system']);

export interface GlucoseRanges {
  veryLow: number; // < veryLow
  low: number; // low .. high = in range
  high: number;
  veryHigh: number;
}

/** Valori di default dello standard clinico (mg/dL). */
export const DEFAULT_GLUCOSE_RANGES: GlucoseRanges = {
  veryLow: 54,
  low: 70,
  high: 180,
  veryHigh: 250,
};

/**
 * Impostazioni per utente (1:1 con users).
 * I limiti delle fasce sono in mg/dL (unita' canonica) anche se l'utente
 * visualizza in mmol/L: la conversione avviene solo in UI.
 */
export const userSettings = pgTable('user_settings', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),

  locale: text('locale').notNull().default('it'),
  timezone: text('timezone').notNull().default('Europe/Rome'),
  glucoseUnit: glucoseUnitEnum('glucose_unit').notNull().default('mg_dl'),
  theme: themeEnum('theme').notNull().default('system'),

  glucoseRanges: jsonb('glucose_ranges')
    .$type<GlucoseRanges>()
    .notNull()
    .default(DEFAULT_GLUCOSE_RANGES),

  // Promemoria di default per i dispositivi (giorni). Fase 4/7.
  sensorWearDaysDefault: integer('sensor_wear_days_default')
    .notNull()
    .default(14),
  penOpenShelfLifeDaysDefault: integer('pen_open_shelf_life_days_default')
    .notNull()
    .default(28),

  // Notifiche (Fase 5): push web e avvisi email sugli eventi glicemici.
  pushEnabled: boolean('push_enabled').notNull().default(false),
  emailAlertsEnabled: boolean('email_alerts_enabled').notNull().default(false),
  // Intervallo minimo tra due avvisi consecutivi (anti-spam).
  alertCooldownMinutes: integer('alert_cooldown_minutes').notNull().default(30),
  // Fascia di silenzio (formato "HH:MM", ora locale dell'utente). Null = attiva.
  quietHoursStart: text('quiet_hours_start'),
  quietHoursEnd: text('quiet_hours_end'),
  lastAlertSentAt: timestamp('last_alert_sent_at', { withTimezone: true }),
  alertsSnoozedUntil: timestamp('alerts_snoozed_until', { withTimezone: true }),
  // Card "Primi passi" chiusa dall'utente (persistita per account).
  setupDismissedAt: timestamp('setup_dismissed_at', { withTimezone: true }),

  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const userSettingsRelations = relations(userSettings, ({ one }) => ({
  user: one(users, {
    fields: [userSettings.userId],
    references: [users.id],
  }),
}));

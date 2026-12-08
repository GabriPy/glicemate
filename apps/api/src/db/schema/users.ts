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
import { sessions } from './sessions.js';
import { userSettings } from './settings.js';
import { consentRecords } from './consent.js';
import { caregiverShares } from './sharing.js';

/**
 * Utenti. L'email e' l'identificativo di login; lo username e' univoco e
 * mostrato nella UI. I dati sanitari NON stanno qui.
 */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    email: text('email').notNull(),
    pendingEmail: text('pending_email'),
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(),
    displayName: text('display_name'),

    // 'owner' = account completo; 'caregiver' = solo visualizzatore dei dati
    // condivisi da altri utenti (non inserisce dati sanitari propri).
    role: text('role').notNull().default('owner'),

    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    locale: text('locale').notNull().default('it'),
    timezone: text('timezone').notNull().default('Europe/Rome'),

    // Blocco progressivo sul login.
    failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),

    // 2FA TOTP (il segreto e' cifrato a riposo con AES-256-GCM).
    totpEnabled: boolean('totp_enabled').notNull().default(false),
    totpSecretEncrypted: text('totp_secret_encrypted'),
    totpConfirmedAt: timestamp('totp_confirmed_at', { withTimezone: true }),

    // Consenso a eta' minima (dichiarazione utente).
    ageConfirmed: boolean('age_confirmed').notNull().default(false),

    // Attività e retention per account inattivi.
    // lastSeenAt è aggiornato al login e, al massimo una volta al giorno,
    // durante l'uso autenticato. lastCaregiverAccessAt conta l'accesso di un
    // caregiver ai dati dell'owner.
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    lastCaregiverAccessAt: timestamp('last_caregiver_access_at', { withTimezone: true }),
    inactivityPausedAt: timestamp('inactivity_paused_at', { withTimezone: true }),
    inactivityWarnedAt: timestamp('inactivity_warned_at', { withTimezone: true }),
    inactivityFinalWarnedAt: timestamp('inactivity_final_warned_at', {
      withTimezone: true,
    }),
    // Sospensione amministrativa (distinta dal lockout per password errate).
    suspendedAt: timestamp('suspended_at', { withTimezone: true }),
    suspendedReason: text('suspended_reason'),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Cancellazione account: se valorizzato, l'utente e' in fase di purge.
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => ({
    emailUnique: uniqueIndex('users_email_unique').on(table.email),
    usernameUnique: uniqueIndex('users_username_unique').on(table.username),
    createdIdx: index('users_created_idx').on(table.createdAt),
    lastSeenIdx: index('users_last_seen_idx').on(table.lastSeenAt),
  }),
);

export const usersRelations = relations(users, ({ many, one }) => ({
  sessions: many(sessions),
  consents: many(consentRecords),
  settings: one(userSettings),
  sharedWithCaregivers: many(caregiverShares, { relationName: 'shareOwner' }),
  caregiverFor: many(caregiverShares, { relationName: 'shareCaregiver' }),
}));

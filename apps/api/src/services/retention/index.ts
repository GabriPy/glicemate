import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { caregiverShares, users } from '../../db/schema/index.js';
import { config } from '../../config/index.js';
import { getEmailProvider } from '../email/index.js';
import { renderCaregiverShareEnded, renderInactivityEmail } from './email.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface InactivityRetentionResult {
  paused: number;
  warned: number;
  finalWarned: number;
  deleted: number;
}

interface InactiveUser {
  id: string;
  email: string;
  locale: string;
  createdAt: Date;
  lastSeenAt: Date | null;
  lastCaregiverAccessAt: Date | null;
  inactivityPausedAt: Date | null;
  inactivityWarnedAt: Date | null;
  inactivityFinalWarnedAt: Date | null;
}

/** Ultima attività utile: accesso utente, accesso caregiver o creazione. */
export function lastActivityAt(user: InactiveUser): Date {
  return new Date(
    Math.max(
      user.createdAt.getTime(),
      user.lastSeenAt?.getTime() ?? 0,
      user.lastCaregiverAccessAt?.getTime() ?? 0,
    ),
  );
}

export function inactivityCutoff(days: number, now: Date): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

export function isOlderThan(
  user: InactiveUser,
  days: number,
  now: Date,
): boolean {
  return lastActivityAt(user).getTime() <= inactivityCutoff(days, now).getTime();
}

async function send(
  to: string,
  email: Omit<ReturnType<typeof renderInactivityEmail>, 'to'>,
): Promise<boolean> {
  try {
    await getEmailProvider().send({ to, ...email });
    return true;
  } catch {
    // Il job non deve fallire per un errore SMTP; il chiamante decide se
    // riprovare senza segnare l'avviso come inviato.
    return false;
  }
}

/**
 * Policy di inattività. Disabilitata di default: viene eseguita solo con
 * INACTIVE_ACCOUNT_RETENTION_ENABLED=true, dopo l'approvazione legale.
 */
export async function runInactivityRetention(
  now: Date = new Date(),
): Promise<InactivityRetentionResult> {
  const result: InactivityRetentionResult = {
    paused: 0,
    warned: 0,
    finalWarned: 0,
    deleted: 0,
  };
  if (!config.INACTIVE_ACCOUNT_RETENTION_ENABLED) return result;
  // Senza un provider email reale gli avvisi non sarebbero recapitati:
  // meglio non sospendere/cancellare nulla finché SMTP non è configurato.
  if (config.EMAIL_PROVIDER !== 'smtp') return result;

  const candidates = await db
    .select({
      id: users.id,
      email: users.email,
      locale: users.locale,
      createdAt: users.createdAt,
      lastSeenAt: users.lastSeenAt,
      lastCaregiverAccessAt: users.lastCaregiverAccessAt,
      inactivityPausedAt: users.inactivityPausedAt,
      inactivityWarnedAt: users.inactivityWarnedAt,
      inactivityFinalWarnedAt: users.inactivityFinalWarnedAt,
    })
    .from(users)
    .where(and(isNotNull(users.emailVerifiedAt), isNull(users.deletedAt)));

  for (const user of candidates) {
    const deletionDue = isOlderThan(
      user,
      config.INACTIVE_ACCOUNT_DELETION_DAYS,
      now,
    );

    if (deletionDue) {
      // Non cancellare mai senza aver inviato l'ultimo avviso. Se l'invio
      // fallisce, riproviamo al prossimo giro e rimandiamo la cancellazione.
      if (!user.inactivityFinalWarnedAt) {
        const deletionDate = new Date(
          lastActivityAt(user).getTime() +
            config.INACTIVE_ACCOUNT_DELETION_DAYS * DAY_MS,
        );
        const sent = await send(
          user.email,
          renderInactivityEmail('final', user.locale, deletionDate),
        );
        if (sent) {
          await db
            .update(users)
            .set({ inactivityFinalWarnedAt: now, updatedAt: now })
            .where(eq(users.id, user.id));
          result.finalWarned += 1;
        }
        continue;
      }

      const caregivers = await db
        .select({ email: users.email, locale: users.locale })
        .from(caregiverShares)
        .innerJoin(users, eq(users.id, caregiverShares.caregiverUserId))
        .where(
          and(
            eq(caregiverShares.ownerUserId, user.id),
            eq(caregiverShares.status, 'accepted'),
          ),
        );

      await db.delete(users).where(eq(users.id, user.id));
      result.deleted += 1;

      for (const caregiver of caregivers) {
        await send(
          caregiver.email,
          renderCaregiverShareEnded(caregiver.locale),
        );
      }
      continue;
    }

    if (
      isOlderThan(
        user,
        config.INACTIVE_ACCOUNT_DELETION_DAYS -
          config.INACTIVE_ACCOUNT_FINAL_WARNING_DAYS,
        now,
      )
    ) {
      if (!user.inactivityFinalWarnedAt) {
        const deletionDate = new Date(
          lastActivityAt(user).getTime() +
            config.INACTIVE_ACCOUNT_DELETION_DAYS * DAY_MS,
        );
        const sent = await send(
          user.email,
          renderInactivityEmail('final', user.locale, deletionDate),
        );
        if (sent) {
          await db
            .update(users)
            .set({ inactivityFinalWarnedAt: now, updatedAt: now })
            .where(eq(users.id, user.id));
          result.finalWarned += 1;
        }
      }
      continue;
    }

    if (isOlderThan(user, config.INACTIVE_ACCOUNT_WARNING_DAYS, now)) {
      if (!user.inactivityWarnedAt) {
        const deletionDate = new Date(
          lastActivityAt(user).getTime() +
            config.INACTIVE_ACCOUNT_DELETION_DAYS * DAY_MS,
        );
        const sent = await send(
          user.email,
          renderInactivityEmail('warning', user.locale, deletionDate),
        );
        if (sent) {
          await db
            .update(users)
            .set({ inactivityWarnedAt: now, updatedAt: now })
            .where(eq(users.id, user.id));
          result.warned += 1;
        }
      }
      continue;
    }

    if (
      isOlderThan(user, config.INACTIVE_ACCOUNT_PAUSE_DAYS, now) &&
      !user.inactivityPausedAt
    ) {
      await db
        .update(users)
        .set({ inactivityPausedAt: now, updatedAt: now })
        .where(eq(users.id, user.id));
      await send(user.email, renderInactivityEmail('paused', user.locale));
      result.paused += 1;
    }
  }

  return result;
}

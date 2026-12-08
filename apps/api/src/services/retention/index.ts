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
): Promise<void> {
  try {
    await getEmailProvider().send({ to, ...email });
  } catch {
    // Il job non deve fallire per un errore SMTP.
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
    // La cancellazione ha priorità: se il termine è passato non serve altro.
    if (isOlderThan(user, config.INACTIVE_ACCOUNT_DELETION_DAYS, now)) {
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
        await db
          .update(users)
          .set({ inactivityFinalWarnedAt: now, updatedAt: now })
          .where(eq(users.id, user.id));
        const deletionDate = new Date(
          lastActivityAt(user).getTime() +
            config.INACTIVE_ACCOUNT_DELETION_DAYS * DAY_MS,
        );
        await send(
          user.email,
          renderInactivityEmail('final', user.locale, deletionDate),
        );
        result.finalWarned += 1;
      }
      continue;
    }

    if (isOlderThan(user, config.INACTIVE_ACCOUNT_WARNING_DAYS, now)) {
      if (!user.inactivityWarnedAt) {
        await db
          .update(users)
          .set({ inactivityWarnedAt: now, updatedAt: now })
          .where(eq(users.id, user.id));
        const deletionDate = new Date(
          lastActivityAt(user).getTime() +
            config.INACTIVE_ACCOUNT_DELETION_DAYS * DAY_MS,
        );
        await send(
          user.email,
          renderInactivityEmail('warning', user.locale, deletionDate),
        );
        result.warned += 1;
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

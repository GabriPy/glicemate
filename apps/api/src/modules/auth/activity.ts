import { eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { users } from '../../db/schema/index.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Segna l'attività dell'utente. Non scrive a ogni richiesta: il chiamante
 * aggiorna solo se l'ultimo accesso è più vecchio di 24h (o se ci sono flag di
 * inattività da azzerare). L'accesso del caregiver aggiorna l'attività
 * dell'owner, così un account seguito attivamente non viene considerato
 * abbandonato.
 */
export async function touchUserActivity(
  userId: string,
  options: { caregiver?: boolean; force?: boolean } = {},
): Promise<void> {
  const rows = await db
    .select({
      lastSeenAt: users.lastSeenAt,
      inactivityPausedAt: users.inactivityPausedAt,
      inactivityWarnedAt: users.inactivityWarnedAt,
      inactivityFinalWarnedAt: users.inactivityFinalWarnedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const row = rows[0];
  if (!row) return;

  const now = new Date();
  const needsTouch =
    options.force ||
    options.caregiver ||
    !row.lastSeenAt ||
    now.getTime() - row.lastSeenAt.getTime() > DAY_MS ||
    row.inactivityPausedAt !== null ||
    row.inactivityWarnedAt !== null ||
    row.inactivityFinalWarnedAt !== null;
  if (!needsTouch) return;

  await db
    .update(users)
    .set({
      lastSeenAt: now,
      ...(options.caregiver ? { lastCaregiverAccessAt: now } : {}),
      inactivityPausedAt: null,
      inactivityWarnedAt: null,
      inactivityFinalWarnedAt: null,
      updatedAt: now,
    })
    .where(eq(users.id, userId));
}

export { DAY_MS as ACTIVITY_TOUCH_INTERVAL_MS };

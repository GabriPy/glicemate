import { and, desc, eq, isNull, or } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  glucoseReadings,
  userSettings,
  users,
} from '../../db/schema/index.js';
import { classifyGlucose } from '../../lib/glucose.js';
import { config } from '../../config/index.js';
import {
  dispatchGlucoseAlert,
  isQuietNow,
  isSnoozed,
  markAlertSent,
} from './service.js';

/**
 * Job periodico: valuta l'ultima lettura di ogni utente con notifiche attive
 * e invia un avviso se la glicemia e' fuori range, rispettando cooldown e
 * fascia di silenzio. NON e' un dispositivo medico: e' un promemoria.
 */
export function startGlucoseAlertScheduler(
  log: (message: string) => void,
): () => void {
  const intervalMs = config.ALERT_CHECK_INTERVAL_MINUTES * 60_000;
  let running = false;

  const tick = async (): Promise<void> => {
    if (running) return;
    running = true;
    try {
      const candidates = await db
        .select({
          userId: users.id,
          timezone: users.timezone,
          ranges: userSettings.glucoseRanges,
          lastAlertSentAt: userSettings.lastAlertSentAt,
          cooldownMinutes: userSettings.alertCooldownMinutes,
          quietStart: userSettings.quietHoursStart,
          quietEnd: userSettings.quietHoursEnd,
          snoozedUntil: userSettings.alertsSnoozedUntil,
        })
        .from(userSettings)
        .innerJoin(users, eq(users.id, userSettings.userId))
        .where(
          and(
            or(
              eq(userSettings.pushEnabled, true),
              eq(userSettings.emailAlertsEnabled, true),
            ),
            isNull(users.inactivityPausedAt),
          ),
        );

      const now = new Date();

      for (const c of candidates) {
        const [latest] = await db
          .select({ valueMgdl: glucoseReadings.valueMgdl })
          .from(glucoseReadings)
          .where(eq(glucoseReadings.userId, c.userId))
          .orderBy(desc(glucoseReadings.measuredAt))
          .limit(1);

        if (!latest) continue;

        const band = classifyGlucose(latest.valueMgdl, c.ranges);
        if (band === 'in_range') continue;

        if (isSnoozed(now, c.snoozedUntil)) continue;

        if (isQuietNow(now, c.quietStart, c.quietEnd, c.timezone)) continue;

        if (c.lastAlertSentAt) {
          const elapsedMin =
            (now.getTime() - c.lastAlertSentAt.getTime()) / 60_000;
          if (elapsedMin < c.cooldownMinutes) continue;
        }

        try {
          const result = await dispatchGlucoseAlert(c.userId);
          await markAlertSent(c.userId);
          if (result.push === 0 && !result.email) {
            log(`Avviso glicemico non recapitato per utente ${c.userId}`);
          }
        } catch (err) {
          log(
            `Avviso glicemico fallito per utente ${c.userId}: ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        }
      }
    } catch (err) {
      log(
        `Scheduler avvisi: errore imprevisto: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    } finally {
      running = false;
    }
  };

  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}

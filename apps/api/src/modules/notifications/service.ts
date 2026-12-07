import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  alertLogs,
  pushSubscriptions,
  userSettings,
  users,
} from '../../db/schema/index.js';
import {
  getEmailProvider,
  glucoseAlertBody,
  renderGlucoseAlert,
  toOutgoingEmail,
} from '../../services/email/index.js';
import { isPushConfigured, sendPush, type PushPayload } from '../../services/push/index.js';
import { config } from '../../config/index.js';

export interface NotificationPreferences {
  pushEnabled: boolean;
  emailAlertsEnabled: boolean;
  alertCooldownMinutes: number;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  snoozedUntil: Date | null;
}

async function ensureSettings(userId: string) {
  const rows = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  if (rows[0]) return rows[0];
  const created = await db.insert(userSettings).values({ userId }).returning();
  return created[0]!;
}

export async function getPreferences(
  userId: string,
): Promise<NotificationPreferences> {
  const s = await ensureSettings(userId);
  return {
    pushEnabled: s.pushEnabled,
    emailAlertsEnabled: s.emailAlertsEnabled,
    alertCooldownMinutes: s.alertCooldownMinutes,
    quietHoursStart: s.quietHoursStart,
    quietHoursEnd: s.quietHoursEnd,
    snoozedUntil: s.alertsSnoozedUntil,
  };
}

export async function updatePreferences(
  userId: string,
  data: Partial<NotificationPreferences>,
): Promise<NotificationPreferences> {
  await ensureSettings(userId);
  await db
    .update(userSettings)
    .set({
      ...(data.pushEnabled !== undefined ? { pushEnabled: data.pushEnabled } : {}),
      ...(data.emailAlertsEnabled !== undefined
        ? { emailAlertsEnabled: data.emailAlertsEnabled }
        : {}),
      ...(data.alertCooldownMinutes !== undefined
        ? { alertCooldownMinutes: data.alertCooldownMinutes }
        : {}),
      ...(data.quietHoursStart !== undefined
        ? { quietHoursStart: data.quietHoursStart }
        : {}),
      ...(data.quietHoursEnd !== undefined
        ? { quietHoursEnd: data.quietHoursEnd }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(userSettings.userId, userId));
  return getPreferences(userId);
}

export async function countSubscriptions(userId: string): Promise<number> {
  const rows = await db
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));
  return rows.length;
}

export async function saveSubscription(
  userId: string,
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
  userAgent: string | null,
): Promise<void> {
  await db
    .insert(pushSubscriptions)
    .values({
      userId,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      userAgent,
    })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: {
        userId,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
        userAgent,
      },
    });
}

export async function deleteSubscription(
  userId: string,
  endpoint: string,
): Promise<void> {
  await db
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.userId, userId),
        eq(pushSubscriptions.endpoint, endpoint),
      ),
    );
}

/** Invia una notifica push a tutte le sottoscrizioni dell'utente. */
export async function sendPushToUser(
  userId: string,
  payload: PushPayload,
): Promise<{ sent: number; removed: number }> {
  if (!isPushConfigured()) return { sent: 0, removed: 0 };

  const subs = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));

  let sent = 0;
  let removed = 0;
  for (const sub of subs) {
    const result = await sendPush(
      { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
      payload,
    );
    if (result.ok) {
      sent += 1;
      await db
        .update(pushSubscriptions)
        .set({ lastUsedAt: new Date() })
        .where(eq(pushSubscriptions.id, sub.id));
    } else if (result.gone) {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id));
      removed += 1;
    }
  }
  return { sent, removed };
}

/**
 * Invia un avviso glicemico (push + email in base alle preferenze).
 *
 * Il payload NON contiene dati sanitari: nessun valore glicemico, di insulina
 * o carboidrati, nessuna nota. Il messaggio e' generico e localizzato; i
 * dettagli restano visibili solo dopo l'accesso all'app.
 */
export async function dispatchGlucoseAlert(
  userId: string,
  kind = 'glucose_alert',
): Promise<{ push: number; email: boolean }> {
  const prefs = await getPreferences(userId);
  const userRows = await db
    .select({ email: users.email, locale: users.locale })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const user = userRows[0];
  if (!user) return { push: 0, email: false };

  const dashboardUrl = `${config.APP_BASE_URL}/`;
  const bodyText = glucoseAlertBody(user.locale);

  let push = 0;
  if (prefs.pushEnabled) {
    const res = await sendPushToUser(userId, {
      title: config.APP_NAME,
      body: bodyText,
      url: dashboardUrl,
      // Tag generico: niente fascia clinica nel payload.
      tag: 'glucose-alert',
    });
    push = res.sent;
  }

  let email = false;
  if (prefs.emailAlertsEnabled) {
    try {
      const rendered = renderGlucoseAlert(user.locale, dashboardUrl);
      await getEmailProvider().send(toOutgoingEmail(user.email, rendered));
      email = true;
    } catch {
      email = false;
    }
  }

  await db
    .insert(alertLogs)
    .values({ userId, kind, pushSent: push, emailSent: email });

  return { push, email };
}

export interface AlertHistoryItem {
  id: string;
  kind: string;
  pushSent: number;
  emailSent: boolean;
  createdAt: Date;
}

/** Ultimi avvisi inviati (o tentati), senza dati sanitari. */
export async function listAlertHistory(
  userId: string,
  limit = 20,
): Promise<AlertHistoryItem[]> {
  return db
    .select({
      id: alertLogs.id,
      kind: alertLogs.kind,
      pushSent: alertLogs.pushSent,
      emailSent: alertLogs.emailSent,
      createdAt: alertLogs.createdAt,
    })
    .from(alertLogs)
    .where(eq(alertLogs.userId, userId))
    .orderBy(desc(alertLogs.createdAt))
    .limit(limit);
}

export function isSnoozed(now: Date, until: Date | null): boolean {
  return until !== null && until.getTime() > now.getTime();
}

/** Sospende gli avvisi per N minuti (1-1440). */
export async function snoozeAlerts(
  userId: string,
  minutes: number,
): Promise<NotificationPreferences> {
  await ensureSettings(userId);
  await db
    .update(userSettings)
    .set({ alertsSnoozedUntil: new Date(Date.now() + minutes * 60_000) })
    .where(eq(userSettings.userId, userId));
  return getPreferences(userId);
}

export async function clearSnooze(userId: string): Promise<NotificationPreferences> {
  await ensureSettings(userId);
  await db
    .update(userSettings)
    .set({ alertsSnoozedUntil: null })
    .where(eq(userSettings.userId, userId));
  return getPreferences(userId);
}

/** Marca l'invio di un avviso (per il cooldown). */
export async function markAlertSent(userId: string): Promise<void> {
  await db
    .update(userSettings)
    .set({ lastAlertSentAt: new Date() })
    .where(eq(userSettings.userId, userId));
}

/** True se l'orario corrente, nel fuso dell'utente, cade nella fascia di silenzio. */
export function isQuietNow(
  date: Date,
  start: string | null,
  end: string | null,
  timeZone: string,
): boolean {
  if (!start || !end) return false;

  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const nowMin = h * 60 + m;

  const toMin = (s: string): number => {
    const [hh, mm] = s.split(':').map(Number);
    return (hh ?? 0) * 60 + (mm ?? 0);
  };
  const startMin = toMin(start);
  const endMin = toMin(end);

  if (startMin === endMin) return false;
  return startMin < endMin
    ? nowMin >= startMin && nowMin < endMin
    : nowMin >= startMin || nowMin < endMin;
}

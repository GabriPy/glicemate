import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  pushSubscriptions,
  userSettings,
  users,
} from '../../db/schema/index.js';
import { convertFromMgdl } from '../../lib/glucose.js';
import { getEmailProvider, renderGlucoseAlert, toOutgoingEmail } from '../../services/email/index.js';
import { isPushConfigured, sendPush, type PushPayload } from '../../services/push/index.js';
import { config } from '../../config/index.js';

export interface NotificationPreferences {
  pushEnabled: boolean;
  emailAlertsEnabled: boolean;
  alertCooldownMinutes: number;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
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
 * `bandKey` e' la fascia clinica canonica (very_low..very_high).
 */
export async function dispatchGlucoseAlert(
  userId: string,
  bandKey: string,
  valueMgdl: number,
): Promise<{ push: number; email: boolean }> {
  const prefs = await getPreferences(userId);
  const userRows = await db
    .select({
      email: users.email,
      locale: users.locale,
      unit: userSettings.glucoseUnit,
    })
    .from(users)
    .leftJoin(userSettings, eq(userSettings.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  const user = userRows[0];
  if (!user) return { push: 0, email: false };

  const unit = user.unit ?? 'mg_dl';
  const value = convertFromMgdl(valueMgdl, unit);
  const valueText = unit === 'mmol_l' ? `${value.toFixed(1)} mmol/L` : `${value} mg/dL`;
  const dashboardUrl = `${config.APP_BASE_URL}/`;

  let push = 0;
  if (prefs.pushEnabled) {
    const res = await sendPushToUser(userId, {
      title: config.APP_NAME,
      body: `${valueText}`,
      url: dashboardUrl,
      tag: `glucose-${bandKey}`,
    });
    push = res.sent;
  }

  let email = false;
  if (prefs.emailAlertsEnabled) {
    try {
      const rendered = renderGlucoseAlert(user.locale, valueText, bandKey, dashboardUrl);
      await getEmailProvider().send(toOutgoingEmail(user.email, rendered));
      email = true;
    } catch {
      email = false;
    }
  }

  return { push, email };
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

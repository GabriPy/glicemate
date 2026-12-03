import webpush from 'web-push';
import { config } from '../../config/index.js';

/**
 * Wrapper su web-push. Le chiavi VAPID arrivano dalla configurazione centrale.
 * Se non sono impostate, le funzioni di invio falliscono con un errore chiaro
 * ma l'app continua a funzionare (le notifiche push sono opzionali).
 */

let configured = false;

export function isPushConfigured(): boolean {
  return Boolean(
    config.VAPID_PUBLIC_KEY &&
      config.VAPID_PRIVATE_KEY &&
      config.VAPID_SUBJECT,
  );
}

export function getVapidPublicKey(): string | null {
  return config.VAPID_PUBLIC_KEY ?? null;
}

function ensureConfigured(): void {
  if (configured) return;
  if (!isPushConfigured()) {
    throw new Error('Chiavi VAPID non configurate.');
  }
  webpush.setVapidDetails(
    config.VAPID_SUBJECT!,
    config.VAPID_PUBLIC_KEY!,
    config.VAPID_PRIVATE_KEY!,
  );
  configured = true;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushResult {
  ok: boolean;
  /** true se la sottoscrizione non e' piu' valida (404/410) e va rimossa. */
  gone: boolean;
}

/** Invia una notifica push a una singola sottoscrizione. */
export async function sendPush(
  target: PushTarget,
  payload: PushPayload,
): Promise<PushResult> {
  ensureConfigured();
  try {
    await webpush.sendNotification(
      {
        endpoint: target.endpoint,
        keys: { p256dh: target.p256dh, auth: target.auth },
      },
      JSON.stringify(payload),
    );
    return { ok: true, gone: false };
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) {
      return { ok: false, gone: true };
    }
    return { ok: false, gone: false };
  }
}

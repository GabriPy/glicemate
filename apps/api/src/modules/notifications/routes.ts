import type { FastifyInstance } from 'fastify';
import { logAudit } from '../../lib/audit.js';
import { getVapidPublicKey, isPushConfigured } from '../../services/push/index.js';
import {
  deleteSubscriptionSchema,
  pushSubscriptionSchema,
  snoozeSchema,
  updateNotificationsSchema,
} from './schemas.js';
import {
  clearSnooze,
  countSubscriptions,
  deleteSubscription,
  dispatchGlucoseAlert,
  getPreferences,
  listAlertHistory,
  saveSubscription,
  snoozeAlerts,
  updatePreferences,
} from './service.js';

export async function notificationsRoutes(app: FastifyInstance): Promise<void> {
  const auth = { preHandler: app.requireAuth };

  // Preferenze + stato delle sottoscrizioni + chiave pubblica VAPID.
  app.get('/notifications', auth, async (request) => {
    const userId = request.currentUser!.id;
    const [preferences, subscriptions] = await Promise.all([
      getPreferences(userId),
      countSubscriptions(userId),
    ]);
    return {
      preferences,
      subscriptions,
      pushConfigured: isPushConfigured(),
      vapidPublicKey: getVapidPublicKey(),
    };
  });

  // Aggiorna le preferenze di notifica.
  app.patch('/notifications', auth, async (request) => {
    const userId = request.currentUser!.id;
    const body = updateNotificationsSchema.parse(request.body);
    const preferences = await updatePreferences(userId, body);
    return { preferences };
  });

  // Storico degli avvisi (senza dati sanitari) e stato snooze.
  app.get('/notifications/history', auth, async (request) => {
    return {
      entries: await listAlertHistory(request.currentUser!.id),
      snoozedUntil: (await getPreferences(request.currentUser!.id)).snoozedUntil,
    };
  });

  app.post('/notifications/snooze', auth, async (request) => {
    const { minutes } = snoozeSchema.parse(request.body);
    const preferences = await snoozeAlerts(request.currentUser!.id, minutes);
    return { preferences };
  });

  app.delete('/notifications/snooze', auth, async (request) => {
    const preferences = await clearSnooze(request.currentUser!.id);
    return { preferences };
  });

  // Registra (o aggiorna) una sottoscrizione push del browser.
  app.post('/notifications/subscriptions', auth, async (request) => {
    const userId = request.currentUser!.id;
    const body = pushSubscriptionSchema.parse(request.body);
    await saveSubscription(userId, body, request.headers['user-agent'] ?? null);
    await logAudit({
      actorUserId: userId,
      action: 'notifications.subscribe',
      resource: 'push_subscription',
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    return { ok: true };
  });

  // Rimuove una sottoscrizione push (disiscrizione del dispositivo).
  app.delete('/notifications/subscriptions', auth, async (request) => {
    const userId = request.currentUser!.id;
    const body = deleteSubscriptionSchema.parse(request.body);
    await deleteSubscription(userId, body.endpoint);
    return { ok: true };
  });

  // Invia una notifica di prova (push ed eventualmente email).
  app.post(
    '/notifications/test',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 5, timeWindow: '15 minutes' } },
    },
    async (request) => {
      const userId = request.currentUser!.id;
      // Avviso di prova generico (senza dati sanitari); non aggiorna il cooldown.
      const result = await dispatchGlucoseAlert(userId, 'test');
      return { test: result };
    },
  );
}

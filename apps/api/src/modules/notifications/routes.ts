import type { FastifyInstance } from 'fastify';
import { logAudit } from '../../lib/audit.js';
import { getVapidPublicKey, isPushConfigured } from '../../services/push/index.js';
import {
  deleteSubscriptionSchema,
  pushSubscriptionSchema,
  updateNotificationsSchema,
} from './schemas.js';
import {
  countSubscriptions,
  deleteSubscription,
  dispatchGlucoseAlert,
  getPreferences,
  saveSubscription,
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
  app.post('/notifications/test', auth, async (request) => {
    const userId = request.currentUser!.id;
    // Usiamo un avviso "high" come contenuto di prova; non aggiorna il cooldown.
    const result = await dispatchGlucoseAlert(userId, 'high', 200);
    return { test: result };
  });
}

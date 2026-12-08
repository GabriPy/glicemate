import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { config } from './config/index.js';
import { AppError, ErrorCode, httpStatusFor } from './lib/errors.js';
import { registerSecurity } from './plugins/security.js';
import { registerAuth } from './plugins/auth.js';
import { authRoutes } from './modules/auth/routes.js';
import { settingsRoutes } from './modules/settings/routes.js';
import { glucoseRoutes } from './modules/glucose/routes.js';
import { eventsRoutes } from './modules/events/routes.js';
import { devicesRoutes } from './modules/devices/routes.js';
import { notificationsRoutes } from './modules/notifications/routes.js';
import { sharingRoutes } from './modules/sharing/routes.js';
import { consentRoutes } from './modules/consent/routes.js';
import { securityRoutes } from './modules/security/routes.js';
import { adminRoutes } from './modules/admin/routes.js';
import { db } from './db/index.js';
import { sql } from 'drizzle-orm';
import { buildInfo, publicVersionInfo } from './lib/version.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.isDevelopment ? 'info' : 'warn',
      // Mai loggare header sensibili.
      redact: [
        'req.headers.cookie',
        'req.headers.authorization',
        'req.headers["x-admin-token"]',
      ],
    },
    // In produzione c'è un solo reverse proxy fidato (Caddy): non fidarsi di
    // una catena arbitraria di X-Forwarded-For, altrimenti si può falsificare
    // l'IP usato da rate limit e audit.
    trustProxy: config.isProduction ? (_address: string, hop: number) => hop < 1 : true,
    bodyLimit: 1_000_000, // 1 MB
  });

  await registerSecurity(app);
  await registerAuth(app);

  // Gestione centralizzata degli errori: l'API risponde SOLO con codici.
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      reply.code(error.statusCode);
      return reply.send({
        error: { code: error.code, details: error.details ?? undefined },
      });
    }

    if (error instanceof ZodError) {
      reply.code(400);
      return reply.send({
        error: {
          code: ErrorCode.VALIDATION_ERROR,
          details: error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
      });
    }

    // Rate limit di @fastify/rate-limit.
    if ((error as { statusCode?: number }).statusCode === 429) {
      reply.code(429);
      return reply.send({ error: { code: ErrorCode.RATE_LIMITED } });
    }

    if ((error as { statusCode?: number }).statusCode === 413) {
      reply.code(413);
      return reply.send({ error: { code: ErrorCode.PAYLOAD_TOO_LARGE } });
    }

    request.log.error({ err: error }, 'Errore non gestito');
    reply.code(500);
    return reply.send({ error: { code: ErrorCode.INTERNAL_ERROR } });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404);
    return reply.send({ error: { code: ErrorCode.NOT_FOUND } });
  });

  // Healthcheck (usato da Docker e dal reverse proxy).
  app.get('/health', async () => {
    let dbOk = true;
    try {
      await db.execute(sql`select 1`);
    } catch {
      dbOk = false;
    }
    return {
      status: dbOk ? 'ok' : 'degraded',
      db: dbOk,
      ...buildInfo(),
    };
  });

  // Versione pubblica minima: il commit e il timestamp restano in /health per
  // il monitoraggio interno, non per il fingerprinting anonimo.
  app.get('/api/version', async () => publicVersionInfo());

  // API versionata sotto /api.
  await app.register(
    async (api) => {
      await api.register(authRoutes);
      await api.register(settingsRoutes);
      await api.register(glucoseRoutes);
      await api.register(eventsRoutes);
      await api.register(devicesRoutes);
      await api.register(notificationsRoutes);
      await api.register(sharingRoutes);
      await api.register(consentRoutes);
      await api.register(securityRoutes);
      await api.register(adminRoutes);
    },
    { prefix: '/api' },
  );

  return app;
}

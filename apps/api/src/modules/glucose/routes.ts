import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { glurooAccounts } from '../../db/schema/index.js';
import { logAudit } from '../../lib/audit.js';
import { AppError, ErrorCode } from '../../lib/errors.js';
import { encryptCredentials, decryptCredentials, syncAccount } from '../../services/gluroo/sync.js';
import type { GlurooCredentials } from '../../services/gluroo/client.js';
import { assertPublicProviderUrl } from '../../lib/ssrf.js';
import {
  readingsQuerySchema,
  upsertConnectionSchema,
} from './schemas.js';
import { getConnection, getLatest, getReadings } from './service.js';

export async function glucoseRoutes(app: FastifyInstance): Promise<void> {
  // Connessione al provider e letture grezze sono riservate all'owner.
  app.addHook('preHandler', app.requireOwner);
  const auth = { preHandler: app.requireAuth };

  // Stato della connessione al provider glicemico.
  app.get('/glucose/connection', auth, async (request) => {
    return { connection: await getConnection(request.currentUser!.id) };
  });

  // Crea o aggiorna la connessione (credenziali cifrate a riposo).
  app.put(
    '/glucose/connection',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    },
    async (request) => {
      const userId = request.currentUser!.id;
      const body = upsertConnectionSchema.parse(request.body);

      try {
        // In sviluppo il mock può usare HTTP/localhost; in produzione solo
        // provider HTTPS pubblici.
        if (process.env.NODE_ENV === 'production') {
          await assertPublicProviderUrl(body.baseUrl);
        }
      } catch {
        throw new AppError(ErrorCode.GLUROO_URL_NOT_ALLOWED);
      }

      const existingRows = await db
        .select({
          baseUrl: glurooAccounts.baseUrl,
          credentialsEncrypted: glurooAccounts.credentialsEncrypted,
        })
        .from(glurooAccounts)
        .where(eq(glurooAccounts.userId, userId))
        .limit(1);
      const existing = existingRows[0];
      let existingCreds: GlurooCredentials = {};
      if (existing) {
        try {
          existingCreds = decryptCredentials(existing.credentialsEncrypted);
        } catch {
          existingCreds = {};
        }
      }

      const sameHost =
        !existing ||
        existing.baseUrl.replace(/\/+$/, '') === body.baseUrl.replace(/\/+$/, '');
      const hasNewCredentials = Boolean(
        body.token || body.apiSecretHeader || body.username || body.password,
      );
      if (!sameHost && !hasNewCredentials) {
        throw new AppError(ErrorCode.GLUROO_CREDENTIALS_REQUIRED);
      }

      const merged: GlurooCredentials = sameHost
        ? {
            ...(body.token || existingCreds.token
              ? { token: body.token || existingCreds.token }
              : {}),
            ...(body.apiSecretHeader || existingCreds.apiSecretHeader
              ? { apiSecretHeader: body.apiSecretHeader || existingCreds.apiSecretHeader }
              : {}),
            ...(body.username || existingCreds.username
              ? { username: body.username || existingCreds.username }
              : {}),
            ...(body.password || existingCreds.password
              ? { password: body.password || existingCreds.password }
              : {}),
          }
        : {
            ...(body.token ? { token: body.token } : {}),
            ...(body.apiSecretHeader ? { apiSecretHeader: body.apiSecretHeader } : {}),
            ...(body.username ? { username: body.username } : {}),
            ...(body.password ? { password: body.password } : {}),
          };

      const creds: GlurooCredentials = merged;
      const encrypted = encryptCredentials(creds);
      const now = new Date();

      await db
        .insert(glurooAccounts)
        .values({
          userId,
          baseUrl: body.baseUrl,
          credentialsEncrypted: encrypted,
          enabled: true,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: glurooAccounts.userId,
          set: {
            baseUrl: body.baseUrl,
            credentialsEncrypted: encrypted,
            enabled: true,
            lastSyncError: null,
            updatedAt: now,
          },
        });

      await logAudit({
        actorUserId: userId,
        action: 'gluroo.connection.set',
        resource: 'gluroo_account',
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
      });

      // Tentiamo subito un sync per dare feedback, ma non blocchiamo il salvataggio.
      let sync: { ok: boolean; inserted?: number } = { ok: false };
      try {
        const result = await syncAccount(userId);
        sync = { ok: true, inserted: result.inserted };
      } catch {
        sync = { ok: false };
      }

      return { connection: await getConnection(userId), sync };
    },
  );

  // Rimuove la connessione (le letture gia' sincronizzate restano).
  app.delete('/glucose/connection', auth, async (request) => {
    const userId = request.currentUser!.id;
    await db.delete(glurooAccounts).where(eq(glurooAccounts.userId, userId));
    await logAudit({
      actorUserId: userId,
      action: 'gluroo.connection.delete',
      resource: 'gluroo_account',
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    return { ok: true };
  });

  // Sincronizzazione manuale.
  app.post(
    '/glucose/sync',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 20, timeWindow: '15 minutes' } },
    },
    async (request) => {
      const userId = request.currentUser!.id;
      const result = await syncAccount(userId);
      return { sync: { ok: true, ...result } };
    },
  );

  // Letture in cache (filtri opzionali from/to, limit).
  app.get('/glucose/readings', auth, async (request) => {
    const userId = request.currentUser!.id;
    const query = readingsQuerySchema.parse(request.query);
    const readings = await getReadings(userId, {
      ...(query.from ? { from: new Date(query.from) } : {}),
      ...(query.to ? { to: new Date(query.to) } : {}),
      limit: query.limit,
    });
    return { readings };
  });

  // Ultima lettura + fascia clinica.
  app.get('/glucose/latest', auth, async (request) => {
    const userId = request.currentUser!.id;
    const latest = await getLatest(userId);
    return { latest };
  });
}

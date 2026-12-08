import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { COOKIE_NAMES } from '../lib/branding.js';
import { AppError, ErrorCode } from '../lib/errors.js';
import {
  resolveSession,
  type AuthenticatedUser,
} from '../modules/auth/session.js';
import { hasAcceptedCurrentLegal } from '../modules/consent/service.js';
import {
  ACTIVITY_TOUCH_INTERVAL_MS,
  touchUserActivity,
} from '../modules/auth/activity.js';

declare module 'fastify' {
  interface FastifyRequest {
    currentUser: AuthenticatedUser | null;
    currentSessionId: string | null;
  }
  interface FastifyInstance {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireOwner: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

/** Popola request.currentUser a partire dal cookie di sessione, se presente. */
export async function registerAuth(app: FastifyInstance): Promise<void> {
  app.decorateRequest('currentUser', null);
  app.decorateRequest('currentSessionId', null);

  app.addHook('onRequest', async (request) => {
    const token = request.cookies[COOKIE_NAMES.session];
    if (!token) return;
    const resolved = await resolveSession(token);
    if (resolved) {
      request.currentUser = resolved.user;
      request.currentSessionId = resolved.sessionId;

      // Throttle: una scrittura al giorno è sufficiente per la retention.
      const needsTouch =
        !resolved.user.lastSeenAt ||
        Date.now() - resolved.user.lastSeenAt.getTime() >
          ACTIVITY_TOUCH_INTERVAL_MS ||
        resolved.user.inactivityPausedAt !== null ||
        resolved.user.inactivityWarnedAt !== null ||
        resolved.user.inactivityFinalWarnedAt !== null;
      if (needsTouch) {
        await touchUserActivity(resolved.user.id);
        resolved.user.lastSeenAt = new Date();
        resolved.user.inactivityPausedAt = null;
        resolved.user.inactivityWarnedAt = null;
        resolved.user.inactivityFinalWarnedAt = null;
      }
    }
  });

  /**
   * Blocco server-side della riaccettazione legale. La UI mostra il modal, ma
   * senza questo controllo un client potrebbe continuare a chiamare le API
   * senza accettare le nuove versioni. Sono escluse solo le rotte necessarie
   * a leggere lo stato e a registrare l'accettazione (oltre ad auth/health).
   */
  app.addHook('onRequest', async (request) => {
    if (!request.currentUser) return;
    const path = request.url.split('?')[0] ?? '';
    const allowed =
      path.startsWith('/api/auth/') ||
      path === '/api/consent' ||
      path === '/api/consent/legal' ||
      path === '/health' ||
      path === '/api/health' ||
      path === '/api/version';
    if (allowed) return;

    if (!(await hasAcceptedCurrentLegal(request.currentUser.id))) {
      throw new AppError(ErrorCode.LEGAL_ACCEPTANCE_REQUIRED);
    }
  });

  app.decorate(
    'requireAuth',
    async function requireAuth(request: FastifyRequest): Promise<void> {
      if (!request.currentUser) {
        throw new AppError(ErrorCode.UNAUTHORIZED);
      }
      if (!request.currentUser.emailVerifiedAt) {
        throw new AppError(ErrorCode.AUTH_EMAIL_NOT_VERIFIED);
      }
    },
  );

  app.decorate(
    'requireOwner',
    async function requireOwner(
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<void> {
      await app.requireAuth(request, reply);
      if (request.currentUser?.role !== 'owner') {
        throw new AppError(ErrorCode.FORBIDDEN);
      }
    },
  );
}

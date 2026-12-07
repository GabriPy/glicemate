import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { COOKIE_NAMES } from '../lib/branding.js';
import { AppError, ErrorCode } from '../lib/errors.js';
import {
  resolveSession,
  type AuthenticatedUser,
} from '../modules/auth/session.js';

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

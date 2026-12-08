import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
  disableTotpSchema,
  emailOnlySchema,
  loginSchema,
  registerCaregiverSchema,
  registerSchema,
  resetPasswordSchema,
  setupTotpSchema,
  totpCodeSchema,
  updateProfileSchema,
  upgradeOwnerSchema,
  verifyEmailSchema,
} from './schemas.js';
import * as authService from './service.js';
import { createSession, listUserSessions, revokeAllUserSessions, revokeSession, revokeUserSession } from './session.js';
import {
  getClientMeta,
  sessionCookieOptions,
} from '../../plugins/security.js';
import { COOKIE_NAMES } from '../../lib/branding.js';
import { AppError, ErrorCode } from '../../lib/errors.js';
import { logAudit } from '../../lib/audit.js';
import { acceptInvite, getInviteForRegistration } from '../sharing/service.js';
import type { AuthenticatedUser } from './session.js';

function publicUser(user: AuthenticatedUser) {
  return {
    id: user.id,
    email: user.email,
    pendingEmail: user.pendingEmail,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    locale: user.locale,
    timezone: user.timezone,
    emailVerified: Boolean(user.emailVerifiedAt),
    totpEnabled: user.totpEnabled,
  };
}

/** Handler per /auth/me, riusato come probe dal frontend. */
function meHandler(request: FastifyRequest, reply: import('fastify').FastifyReply) {
  reply.issueCsrfToken();
  if (!request.currentUser) {
    return { user: null };
  }
  return { user: publicUser(request.currentUser) };
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.get('/auth/csrf', async (_request, reply) => {
    const csrfToken = reply.issueCsrfToken();
    return { csrfToken };
  });

  app.get('/auth/me', async (request, reply) => meHandler(request, reply));

  app.get(
    '/auth/sessions',
    { preHandler: app.requireAuth },
    async (request) => {
      const sessions = await listUserSessions(request.currentUser!.id);
      return {
        sessions: sessions.map((session) => ({
          ...session,
          current: session.id === request.currentSessionId,
        })),
      };
    },
  );

  app.delete(
    '/auth/sessions/:id',
    { preHandler: app.requireAuth },
    async (request, reply) => {
      const userId = request.currentUser!.id;
      const { id } = request.params as { id: string };
      const revoked = await revokeUserSession(userId, id);
      if (!revoked) throw new AppError(ErrorCode.NOT_FOUND);

      const current = id === request.currentSessionId;
      if (current) {
        reply.clearCookie(COOKIE_NAMES.session, sessionCookieOptions());
      }
      await logAudit({
        actorUserId: userId,
        action: 'auth.session_revoke',
        resource: 'session',
        resourceId: id,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
      });
      return { ok: true, current };
    },
  );

  app.delete(
    '/auth/sessions',
    { preHandler: app.requireAuth },
    async (request) => {
      const userId = request.currentUser!.id;
      await revokeAllUserSessions(userId, request.currentSessionId ?? undefined);
      await logAudit({
        actorUserId: userId,
        action: 'auth.sessions_revoke_others',
        resource: 'user',
        resourceId: userId,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
      });
      return { ok: true };
    },
  );

  app.patch(
    '/auth/profile',
    { preHandler: app.requireAuth },
    async (request) => {
      const body = updateProfileSchema.parse(request.body);
      const displayName = body.displayName?.trim() || null;
      await authService.updateDisplayName(
        request.currentUser!.id,
        displayName,
        getClientMeta(request),
      );
      const user = await loadPublicUser(request.currentUser!.id);
      return { user: publicUser(user) };
    },
  );

  app.post(
    '/auth/upgrade-owner',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
    },
    async (request) => {
      const body = upgradeOwnerSchema.parse(request.body);
      await authService.upgradeToOwner(
        request.currentUser!.id,
        body.acceptedHealth,
        getClientMeta(request),
      );
      const user = await loadPublicUser(request.currentUser!.id);
      return { user: publicUser(user) };
    },
  );

  app.post(
    '/auth/change-email',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
    },
    async (request) => {
      const body = changeEmailSchema.parse(request.body);
      return authService.requestEmailChange(
        request.currentUser!.id,
        body.email,
        body.password,
        getClientMeta(request),
      );
    },
  );

  app.post(
    '/auth/register',
    {
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    },
    async (request, reply) => {
      const body = registerSchema.parse(request.body);
      await authService.register(body, getClientMeta(request));
      reply.code(201);
      return { ok: true };
    },
  );

  // Registrazione "visualizzatore" a partire da un invito caregiver.
  // Email e token devono corrispondere all'invito; l'email e' gia' verificata.
  app.post(
    '/auth/register-caregiver',
    {
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    },
    async (request, reply) => {
      const body = registerCaregiverSchema.parse(request.body);
      const invite = await getInviteForRegistration(body.token, body.email);
      if (invite.existingUser) throw new AppError(ErrorCode.USER_EMAIL_TAKEN);

      const { userId } = await authService.registerCaregiver(
        {
          email: body.email,
          password: body.password,
          ageConfirmed: body.ageConfirmed,
          acceptedTerms: body.acceptedTerms,
          acceptedPrivacy: body.acceptedPrivacy,
        },
        getClientMeta(request),
      );

      try {
        await acceptInvite(body.token, userId);
      } catch (err) {
        await authService.purgeUser(userId);
        throw err;
      }

      await logAudit({
        actorUserId: userId,
        action: 'sharing.accept_caregiver_registration',
        resource: 'caregiver_share',
        resourceId: invite.ownerUserId,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
      });

      const token = await createSession(userId, getClientMeta(request));
      reply.setCookie(COOKIE_NAMES.session, token, sessionCookieOptions());
      reply.code(201);

      const user = await loadPublicUser(userId);
      return { user: publicUser(user) };
    },
  );

  app.post(
    '/auth/verify-email',
    { config: { rateLimit: { max: 20, timeWindow: '15 minutes' } } },
    async (request) => {
      const body = verifyEmailSchema.parse(request.body);
      await authService.verifyEmail(body.token);
      return { ok: true };
    },
  );

  app.post(
    '/auth/resend-verification',
    { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
    async (request) => {
      const body = emailOnlySchema.parse(request.body);
      await authService.resendVerification(body.email);
      return { ok: true };
    },
  );

  app.post(
    '/auth/login',
    { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (request, reply) => {
      const body = loginSchema.parse(request.body);
      const { userId } = await authService.login(body, getClientMeta(request));

      const token = await createSession(userId, getClientMeta(request));
      reply.setCookie(COOKIE_NAMES.session, token, sessionCookieOptions());

      const user = await loadPublicUser(userId);
      return { user: publicUser(user) };
    },
  );

  app.post('/auth/logout', async (request, reply) => {
    if (request.currentSessionId) {
      await revokeSession(request.currentSessionId);
    }
    reply.clearCookie(COOKIE_NAMES.session, { path: '/' });
    return { ok: true };
  });

  app.post(
    '/auth/forgot-password',
    { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
    async (request) => {
      const body = emailOnlySchema.parse(request.body);
      await authService.requestPasswordReset(body.email);
      return { ok: true };
    },
  );

  app.post(
    '/auth/reset-password',
    { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (request) => {
      const body = resetPasswordSchema.parse(request.body);
      await authService.resetPassword(body.token, body.password);
      return { ok: true };
    },
  );

  app.post(
    '/auth/change-password',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    },
    async (request) => {
      const body = changePasswordSchema.parse(request.body);
      await authService.changePassword(
        request.currentUser!.id,
        body.currentPassword,
        body.newPassword,
        request.currentSessionId ?? undefined,
      );
      return { ok: true };
    },
  );

  // --- 2FA -----------------------------------------------------------------

  app.post(
    '/auth/2fa/setup',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
    },
    async (request) => {
      const user = request.currentUser!;
      const body = setupTotpSchema.parse(request.body);
      const result = await authService.setupTotp(
        user.id,
        user.email,
        body.password,
      );
      return result;
    },
  );

  app.post(
    '/auth/2fa/confirm',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    },
    async (request) => {
      const body = totpCodeSchema.parse(request.body);
      const result = await authService.confirmTotp(
        request.currentUser!.id,
        body.code,
      );
      // Un secondo fattore appena attivato deve invalidare le sessioni aperte
      // prima dell'attivazione, tranne quella corrente.
      await revokeAllUserSessions(
        request.currentUser!.id,
        request.currentSessionId ?? undefined,
      );
      return result;
    },
  );

  app.post(
    '/auth/2fa/disable',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 5, timeWindow: '15 minutes' } },
    },
    async (request) => {
      const body = disableTotpSchema.parse(request.body);
      await authService.disableTotp(
        request.currentUser!.id,
        body.password,
        body.code,
      );
      return { ok: true };
    },
  );

  // Cancellazione account (diritto all'oblio): richiede la password.
  app.delete(
    '/auth/account',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 5, timeWindow: '15 minutes' } },
    },
    async (request, reply) => {
      const body = deleteAccountSchema.parse(request.body);
      await authService.deleteAccount(request.currentUser!.id, body.password);
      reply.clearCookie(COOKIE_NAMES.session, { path: '/' });
      return { ok: true };
    },
  );
}

async function loadPublicUser(userId: string): Promise<AuthenticatedUser> {
  const { db } = await import('../../db/index.js');
  const { users } = await import('../../db/schema/index.js');
  const { eq } = await import('drizzle-orm');
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      pendingEmail: users.pendingEmail,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      locale: users.locale,
      timezone: users.timezone,
      emailVerifiedAt: users.emailVerifiedAt,
      totpEnabled: users.totpEnabled,
      lastSeenAt: users.lastSeenAt,
      inactivityPausedAt: users.inactivityPausedAt,
      inactivityWarnedAt: users.inactivityWarnedAt,
      inactivityFinalWarnedAt: users.inactivityFinalWarnedAt,
      suspendedAt: users.suspendedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const user = rows[0];
  if (!user) throw new AppError(ErrorCode.NOT_FOUND);
  return user;
}

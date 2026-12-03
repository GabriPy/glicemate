import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import crypto from 'node:crypto';
import { config } from '../config/index.js';
import { COOKIE_NAMES } from '../lib/branding.js';
import { AppError, ErrorCode } from '../lib/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Plugin trasversale di sicurezza: cookie, header di sicurezza, CORS ristretto,
 * rate limiting globale e protezione CSRF (double-submit cookie).
 */
export async function registerSecurity(app: FastifyInstance): Promise<void> {
  await app.register(cookie);

  await app.register(helmet, {
    contentSecurityPolicy: config.isProduction
      ? {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:'],
            connectSrc: ["'self'"],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            frameAncestors: ["'none'"],
            formAction: ["'self'"],
            upgradeInsecureRequests: [],
          },
        }
      : false,
    hsts: config.isProduction
      ? { maxAge: 15552000, includeSubDomains: true, preload: true }
      : false,
    referrerPolicy: { policy: 'no-referrer' },
  });

  await app.register(cors, {
    origin: config.CORS_ORIGIN.split(',').map((o) => o.trim()),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await app.register(rateLimit, {
    global: true,
    max: 300,
    timeWindow: '1 minute',
    // Le rotte possono sovrascrivere i limiti con config.rateLimit.
  });

  /**
   * CSRF: garantiamo che esista un cookie CSRF leggibile da JS in tutte le
   * risposte di metodi sicuri; per i metodi che modificano stato verifichiamo
   * che l'header X-CSRF-Token combaci col cookie.
   */
  app.decorateReply(
    'issueCsrfToken',
    function issueCsrfToken(this: FastifyReply): string {
      const existing = this.request.cookies[COOKIE_NAMES.csrf];
      if (existing) return existing;
      const token = generateCsrfToken();
      this.setCookie(COOKIE_NAMES.csrf, token, {
        path: '/',
        httpOnly: false,
        sameSite: 'lax',
        secure: config.isProduction,
        maxAge: 60 * 60 * 12,
      });
      return token;
    },
  );

  app.addHook('onRequest', async (request, reply) => {
    if (SAFE_METHODS.has(request.method)) {
      reply.issueCsrfToken();
      return;
    }

    // Esclude il preflight e le richieste senza corpo di auth iniziale.
    const cookieToken = request.cookies[COOKIE_NAMES.csrf];
    const headerToken = request.headers['x-csrf-token'];
    if (
      !cookieToken ||
      typeof headerToken !== 'string' ||
      !timingSafeEqualStr(cookieToken, headerToken)
    ) {
      throw new AppError(ErrorCode.CSRF_INVALID);
    }
  });
}

declare module 'fastify' {
  interface FastifyReply {
    issueCsrfToken(): string;
  }
}

export function sessionCookieOptions() {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: config.isProduction,
    maxAge: config.SESSION_TTL_DAYS * 24 * 60 * 60,
  };
}

export function getClientMeta(request: FastifyRequest) {
  return {
    ipAddress: request.ip,
    userAgent: request.headers['user-agent'],
  };
}

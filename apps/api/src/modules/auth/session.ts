import { and, desc, eq, gt, isNull, ne } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { sessions, users } from '../../db/schema/index.js';
import { config } from '../../config/index.js';
import { generateToken, sha256 } from '../../lib/crypto.js';

export interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  pendingEmail: string | null;
  username: string;
  displayName: string | null;
  role: string;
  locale: string;
  timezone: string;
  emailVerifiedAt: Date | null;
  totpEnabled: boolean;
  lastSeenAt: Date | null;
  inactivityPausedAt: Date | null;
  inactivityWarnedAt: Date | null;
  inactivityFinalWarnedAt: Date | null;
  suspendedAt: Date | null;
}

/**
 * Crea una sessione server-side e restituisce il token in chiaro da mettere
 * nel cookie. Nel DB salviamo solo l'hash (SHA-256).
 */
export async function createSession(
  userId: string,
  meta: SessionMeta,
): Promise<string> {
  const token = generateToken(32);
  const expiresAt = new Date(
    Date.now() + config.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  await db.insert(sessions).values({
    userId,
    tokenHash: sha256(token),
    userAgent: meta.userAgent?.slice(0, 255) ?? null,
    ipAddress: meta.ipAddress ?? null,
    expiresAt,
  });

  return token;
}

/**
 * Valida un token di sessione. Regole:
 *  - la sessione deve esistere (per hash) e non essere revocata;
 *  - non deve essere scaduta (scadenza assoluta SESSION_TTL_DAYS);
 *  - l'ultimo utilizzo non deve superare SESSION_IDLE_HOURS (scadenza per
 *    inattivita').
 * In caso positivo aggiorna lastUsedAt (sliding).
 */
export async function resolveSession(
  token: string,
): Promise<{ user: AuthenticatedUser; sessionId: string } | null> {
  const tokenHash = sha256(token);

  const rows = await db
    .select({
      sessionId: sessions.id,
      lastUsedAt: sessions.lastUsedAt,
      expiresAt: sessions.expiresAt,
      user: {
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
      },
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        isNull(sessions.revokedAt),
        isNull(users.deletedAt),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  if (row.user.suspendedAt) return null;

  const now = Date.now();
  if (row.expiresAt.getTime() < now) return null;

  const idleMs = config.SESSION_IDLE_HOURS * 60 * 60 * 1000;
  if (now - row.lastUsedAt.getTime() > idleMs) return null;

  await db
    .update(sessions)
    .set({ lastUsedAt: new Date() })
    .where(eq(sessions.id, row.sessionId));

  return { user: row.user, sessionId: row.sessionId };
}

export async function revokeSession(sessionId: string): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(eq(sessions.id, sessionId));
}

export interface UserSessionInfo {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
}

/** Sessioni attive dell'utente (non revocate, non scadute, non idle). */
export async function listUserSessions(userId: string): Promise<UserSessionInfo[]> {
  const idleThreshold = new Date(
    Date.now() - config.SESSION_IDLE_HOURS * 60 * 60 * 1000,
  );
  return db
    .select({
      id: sessions.id,
      userAgent: sessions.userAgent,
      ipAddress: sessions.ipAddress,
      createdAt: sessions.createdAt,
      lastUsedAt: sessions.lastUsedAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date()),
        gt(sessions.lastUsedAt, idleThreshold),
      ),
    )
    .orderBy(desc(sessions.lastUsedAt));
}

/** Revoca una sessione solo se appartiene all'utente. */
export async function revokeUserSession(
  userId: string,
  sessionId: string,
): Promise<boolean> {
  const revoked = await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(sessions.id, sessionId),
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
      ),
    )
    .returning({ id: sessions.id });
  return revoked.length > 0;
}

export async function revokeAllUserSessions(
  userId: string,
  exceptSessionId?: string,
): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
        exceptSessionId ? ne(sessions.id, exceptSessionId) : undefined,
      ),
    );
}

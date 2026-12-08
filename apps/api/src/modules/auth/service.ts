import { eq, sql } from 'drizzle-orm';
import { authenticator } from 'otplib';
import { db } from '../../db/index.js';
import {
  consentRecords,
  recoveryCodes,
  users,
  userSettings,
  emailVerificationTokens,
  passwordResetTokens,
} from '../../db/schema/index.js';
import { config } from '../../config/index.js';
import { AppError, ErrorCode } from '../../lib/errors.js';
import {
  checkPasswordStrength,
  hashPassword,
  verifyPassword,
} from '../../lib/password.js';
import { decryptString, encryptString, generateToken, sha256 } from '../../lib/crypto.js';
import { logAudit } from '../../lib/audit.js';
import { revokeAllUserSessions } from './session.js';
import {
  getEmailProvider,
  renderResetPassword,
  renderVerifyEmail,
  toOutgoingEmail,
} from '../../services/email/index.js';
import {
  EMAIL_VERIFICATION_TTL_MS,
  LOGIN_LOCK_BASE_MS,
  LOGIN_MAX_ATTEMPTS,
  PASSWORD_RESET_TTL_MS,
  TERMS_VERSION,
  PRIVACY_VERSION,
  HEALTH_CONSENT_VERSION,
  APP_NAME,
} from '../../constants.js';

export interface RegisterInput {
  email: string;
  username: string;
  password: string;
  displayName?: string;
  ageConfirmed: boolean;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  acceptedHealth: boolean;
  locale?: string;
}

export interface RegisterCaregiverInput {
  email: string;
  password: string;
  ageConfirmed: boolean;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
}

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

type UserRow = typeof users.$inferSelect;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function findUserByEmail(email: string): Promise<UserRow | undefined> {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizeEmail(email)))
    .limit(1);
  return rows[0];
}

async function issueEmailVerification(
  user: Pick<UserRow, 'id' | 'email' | 'locale'>,
): Promise<void> {  const token = generateToken(32);
  await db.insert(emailVerificationTokens).values({
    userId: user.id,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
  });

  const url = `${config.APP_BASE_URL}/verify-email?token=${encodeURIComponent(token)}`;
  const rendered = renderVerifyEmail(user.locale, url);
  await getEmailProvider().send(toOutgoingEmail(user.email, rendered));
}

export async function register(
  input: RegisterInput,
  meta: RequestMeta,
): Promise<{ userId: string }> {
  if (!input.ageConfirmed) throw new AppError(ErrorCode.USER_MIN_AGE_REQUIRED);
  if (!input.acceptedTerms || !input.acceptedPrivacy) {
    throw new AppError(ErrorCode.USER_TERMS_NOT_ACCEPTED);
  }
  // Il consenso ai dati sanitari e' separato e obbligatorio per erogare il
  // servizio (l'app tratta dati relativi alla salute per sua natura).
  if (!input.acceptedHealth) throw new AppError(ErrorCode.CONSENT_REQUIRED);

  const strength = checkPasswordStrength(input.password);
  if (!strength.ok) {
    throw new AppError(ErrorCode.USER_PASSWORD_TOO_WEAK, {
      reasons: strength.reasons,
    });
  }

  const email = normalizeEmail(input.email);
  const existingEmail = await findUserByEmail(email);
  if (existingEmail) throw new AppError(ErrorCode.USER_EMAIL_TAKEN);

  const existingUsername = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = lower(${input.username})`)
    .limit(1);
  if (existingUsername.length > 0) {
    throw new AppError(ErrorCode.USER_USERNAME_TAKEN);
  }

  const passwordHash = await hashPassword(input.password);
  const locale = input.locale && config.locales.includes(input.locale)
    ? input.locale
    : config.locales[0]!;

  const created = await db
    .insert(users)
    .values({
      email,
      username: input.username,
      passwordHash,
      displayName: input.displayName?.trim() || null,
      locale,
      timezone: 'Europe/Rome',
      ageConfirmed: true,
    })
    .returning({ id: users.id, email: users.email, locale: users.locale });

  const user = created[0]!;

  await db.insert(userSettings).values({ userId: user.id, locale });

  const now = new Date();
  await db.insert(consentRecords).values([
    {
      userId: user.id,
      type: 'terms',
      version: TERMS_VERSION,
      acceptedAt: now,
      ipAddress: meta.ipAddress ?? null,
    },
    {
      userId: user.id,
      type: 'privacy',
      version: PRIVACY_VERSION,
      acceptedAt: now,
      ipAddress: meta.ipAddress ?? null,
    },
    {
      userId: user.id,
      type: 'health',
      version: HEALTH_CONSENT_VERSION,
      acceptedAt: now,
      ipAddress: meta.ipAddress ?? null,
    },
  ]);

  await issueEmailVerification(user);

  await logAudit({
    actorUserId: user.id,
    action: 'auth.register',
    resource: 'user',
    resourceId: user.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { userId: user.id };
}

/** Username univoco derivato dall'email dell'invito. */
async function generateCaregiverUsername(email: string): Promise<string> {
  const local = (email.split('@')[0] ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 20);
  const base = (local.length >= 3 ? local : `viewer_${local || 'user'}`).slice(0, 25);

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate =
      attempt === 0 ? base : `${base.slice(0, 25)}_${Math.floor(Math.random() * 10_000)}`;
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.username}) = lower(${candidate})`)
      .limit(1);
    if (!existing[0]) return candidate;
  }

  throw new AppError(ErrorCode.CONFLICT);
}

/**
 * Registra un account "visualizzatore" (caregiver) a partire da un invito.
 * L'email e' gia' verificata perché il token e' stato consegnato a quell'indirizzo.
 * Non viene registrato il consenso ai dati sanitari: il caregiver non inserisce
 * dati propri, ma accede in sola lettura a quelli condivisi dall'owner.
 */
export async function registerCaregiver(
  input: RegisterCaregiverInput,
  meta: RequestMeta,
): Promise<{ userId: string }> {
  if (!input.ageConfirmed) throw new AppError(ErrorCode.USER_MIN_AGE_REQUIRED);
  if (!input.acceptedTerms || !input.acceptedPrivacy) {
    throw new AppError(ErrorCode.USER_TERMS_NOT_ACCEPTED);
  }

  const strength = checkPasswordStrength(input.password);
  if (!strength.ok) {
    throw new AppError(ErrorCode.USER_PASSWORD_TOO_WEAK, {
      reasons: strength.reasons,
    });
  }

  const email = normalizeEmail(input.email);
  const existingEmail = await findUserByEmail(email);
  if (existingEmail) throw new AppError(ErrorCode.USER_EMAIL_TAKEN);

  const username = await generateCaregiverUsername(email);
  const passwordHash = await hashPassword(input.password);
  const localPart = email.split('@')[0] ?? 'viewer';

  const created = await db
    .insert(users)
    .values({
      email,
      username,
      passwordHash,
      displayName: localPart.charAt(0).toUpperCase() + localPart.slice(1),
      role: 'caregiver',
      locale: config.locales[0]!,
      timezone: 'Europe/Rome',
      ageConfirmed: true,
      // L'invito ricevuto via email prova il controllo dell'indirizzo.
      emailVerifiedAt: new Date(),
    })
    .returning({ id: users.id });

  const user = created[0]!;
  await db.insert(userSettings).values({ userId: user.id, locale: config.locales[0]! });

  const now = new Date();
  await db.insert(consentRecords).values([
    {
      userId: user.id,
      type: 'terms',
      version: TERMS_VERSION,
      acceptedAt: now,
      ipAddress: meta.ipAddress ?? null,
    },
    {
      userId: user.id,
      type: 'privacy',
      version: PRIVACY_VERSION,
      acceptedAt: now,
      ipAddress: meta.ipAddress ?? null,
    },
  ]);

  await logAudit({
    actorUserId: user.id,
    action: 'auth.register_caregiver',
    resource: 'user',
    resourceId: user.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { userId: user.id };
}

/** Rimuove un account appena creato se l'accettazione dell'invito fallisce. */
export async function purgeUser(userId: string): Promise<void> {
  await db.delete(users).where(eq(users.id, userId));
}

export async function resendVerification(email: string): Promise<void> {
  const user = await findUserByEmail(email);
  // Risposta neutra: non riveliamo se l'email esiste.
  if (!user || user.emailVerifiedAt) return;
  await issueEmailVerification(user);
}

/**
 * Trasforma un account visualizzatore in proprietario, registrando il
 * consenso esplicito ai dati sanitari. Il ruolo viene letto a ogni sessione,
 * quindi ha effetto dal request successivo.
 */
export async function upgradeToOwner(
  userId: string,
  acceptedHealth: boolean,
  meta: RequestMeta,
): Promise<void> {
  if (!acceptedHealth) throw new AppError(ErrorCode.CONSENT_REQUIRED);

  const rows = await db
    .select({ role: users.role, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const user = rows[0];
  if (!user) throw new AppError(ErrorCode.NOT_FOUND);
  if (user.role === 'owner') return;

  const now = new Date();
  await db.insert(consentRecords).values({
    userId,
    type: 'health',
    version: HEALTH_CONSENT_VERSION,
    acceptedAt: now,
    ipAddress: meta.ipAddress ?? null,
  });
  await db
    .update(users)
    .set({ role: 'owner', updatedAt: now })
    .where(eq(users.id, userId));

  await logAudit({
    actorUserId: userId,
    action: 'auth.role_upgraded',
    resource: 'user',
    resourceId: userId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });
}

export async function updateDisplayName(  userId: string,
  displayName: string | null,
  meta: RequestMeta,
): Promise<void> {
  await db
    .update(users)
    .set({ displayName, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await logAudit({
    actorUserId: userId,
    action: 'auth.display_name_updated',
    resource: 'user',
    resourceId: userId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });
}

/**
 * Richiede il cambio email: la nuova email resta "pending" finché l'utente
 * non apre il link inviato al nuovo indirizzo.
 */
export async function requestEmailChange(
  userId: string,
  newEmail: string,
  password: string,
  meta: RequestMeta,
): Promise<{ pendingEmail: string }> {
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      passwordHash: users.passwordHash,
      locale: users.locale,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const user = rows[0];
  if (!user) throw new AppError(ErrorCode.NOT_FOUND);

  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS);

  const email = normalizeEmail(newEmail);
  if (email === user.email) throw new AppError(ErrorCode.VALIDATION_ERROR);
  if (await findUserByEmail(email)) throw new AppError(ErrorCode.USER_EMAIL_TAKEN);

  await db
    .update(users)
    .set({ pendingEmail: email, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await issueEmailVerification({ id: user.id, email, locale: user.locale });

  await logAudit({
    actorUserId: userId,
    action: 'auth.email_change_requested',
    resource: 'user',
    resourceId: userId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { pendingEmail: email };
}

export async function verifyEmail(token: string): Promise<void> {
  const rows = await db
    .select()
    .from(emailVerificationTokens)
    .where(eq(emailVerificationTokens.tokenHash, sha256(token)))
    .limit(1);
  const record = rows[0];

  if (!record) throw new AppError(ErrorCode.TOKEN_INVALID);
  if (record.consumedAt) throw new AppError(ErrorCode.TOKEN_EXPIRED);
  if (record.expiresAt.getTime() < Date.now()) {
    throw new AppError(ErrorCode.TOKEN_EXPIRED);
  }

  await db
    .update(emailVerificationTokens)
    .set({ consumedAt: new Date() })
    .where(eq(emailVerificationTokens.id, record.id));

  const userRows = await db
    .select({
      email: users.email,
      pendingEmail: users.pendingEmail,
    })
    .from(users)
    .where(eq(users.id, record.userId))
    .limit(1);
  const user = userRows[0];
  if (!user) throw new AppError(ErrorCode.NOT_FOUND);

  if (user.pendingEmail) {
    if (user.pendingEmail !== user.email && (await findUserByEmail(user.pendingEmail))) {
      throw new AppError(ErrorCode.USER_EMAIL_TAKEN);
    }
    await db
      .update(users)
      .set({
        email: user.pendingEmail,
        pendingEmail: null,
        emailVerifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, record.userId));
  } else {
    await db
      .update(users)
      .set({ emailVerifiedAt: new Date(), updatedAt: new Date() })
      .where(eq(users.id, record.userId));
  }

  await logAudit({
    actorUserId: record.userId,
    action: user.pendingEmail ? 'auth.email_changed' : 'auth.email_verified',
    resource: 'user',
    resourceId: record.userId,
  });
}

export interface LoginInput {
  email: string;
  password: string;
  totpCode?: string;
}

export type LoginResult = { userId: string };

// Hash Argon2id fisso usato per uniformare i tempi di risposta quando l'email
// non esiste. Non corrisponde a nessuna password reale.
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$HrMUBguelCo+D9I3koWLWw$LUdvD5BZErz8H6Pm9UlnBquxojXP40MovPKTrv0s4Hg';

export async function login(
  input: LoginInput,
  meta: RequestMeta,
): Promise<LoginResult> {
  const user = await findUserByEmail(input.email);

  // Messaggio e costo computazionale identici per utente inesistente,
  // cancellato o password errata.
  if (!user || user.deletedAt) {
    await verifyPassword(DUMMY_PASSWORD_HASH, input.password);
    throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS);
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    throw new AppError(ErrorCode.AUTH_ACCOUNT_LOCKED, {
      until: user.lockedUntil.toISOString(),
    });
  }

  const passwordOk = await verifyPassword(user.passwordHash, input.password);
  if (!passwordOk) {
    const attempts = user.failedLoginAttempts + 1;
    let lockedUntil: Date | null = null;
    if (attempts >= LOGIN_MAX_ATTEMPTS) {
      const exponent = Math.min(attempts - LOGIN_MAX_ATTEMPTS, 4);
      lockedUntil = new Date(Date.now() + LOGIN_LOCK_BASE_MS * 2 ** exponent);
    }
    await db
      .update(users)
      .set({ failedLoginAttempts: attempts, lockedUntil, updatedAt: new Date() })
      .where(eq(users.id, user.id));

    await logAudit({
      actorUserId: user.id,
      action: 'auth.login_failed',
      resource: 'user',
      resourceId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (lockedUntil) throw new AppError(ErrorCode.AUTH_ACCOUNT_LOCKED);
    throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS);
  }

  if (user.suspendedAt) {
    throw new AppError(ErrorCode.AUTH_ACCOUNT_SUSPENDED);
  }

  if (!user.emailVerifiedAt) {
    throw new AppError(ErrorCode.AUTH_EMAIL_NOT_VERIFIED);
  }

  if (user.totpEnabled) {
    if (!input.totpCode) {
      throw new AppError(ErrorCode.AUTH_2FA_REQUIRED);
    }
    const valid = await verifyTotpOrRecovery(user, input.totpCode);
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      let lockedUntil: Date | null = null;
      if (attempts >= LOGIN_MAX_ATTEMPTS) {
        const exponent = Math.min(attempts - LOGIN_MAX_ATTEMPTS, 4);
        lockedUntil = new Date(Date.now() + LOGIN_LOCK_BASE_MS * 2 ** exponent);
      }
      await db
        .update(users)
        .set({ failedLoginAttempts: attempts, lockedUntil, updatedAt: new Date() })
        .where(eq(users.id, user.id));
      await logAudit({
        actorUserId: user.id,
        action: 'auth.2fa_failed',
        resource: 'user',
        resourceId: user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      if (lockedUntil) throw new AppError(ErrorCode.AUTH_ACCOUNT_LOCKED);
      throw new AppError(ErrorCode.AUTH_2FA_INVALID);
    }
  }

  await db
    .update(users)
    .set({
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastSeenAt: new Date(),
      inactivityPausedAt: null,
      inactivityWarnedAt: null,
      inactivityFinalWarnedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  await logAudit({
    actorUserId: user.id,
    action: 'auth.login_success',
    resource: 'user',
    resourceId: user.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { userId: user.id };
}

async function verifyTotpOrRecovery(
  user: UserRow,
  code: string,
): Promise<boolean> {
  const normalized = code.replace(/\s+/g, '').toUpperCase();

  // 1) Prova il codice TOTP a 6 cifre.
  if (user.totpSecretEncrypted && /^\d{6}$/.test(normalized)) {
    const secret = decryptString(user.totpSecretEncrypted);
    if (authenticator.check(normalized, secret)) return true;
  }

  // 2) Prova i codici di recupero (monouso).
  const codeHash = sha256(normalized);
  const rows = await db
    .select()
    .from(recoveryCodes)
    .where(eq(recoveryCodes.codeHash, codeHash))
    .limit(1);
  const match = rows[0];
  if (match && match.userId === user.id && !match.usedAt) {
    await db
      .update(recoveryCodes)
      .set({ usedAt: new Date() })
      .where(eq(recoveryCodes.id, match.id));
    return true;
  }

  return false;
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await findUserByEmail(email);
  // Risposta neutra.
  if (!user || user.deletedAt || user.suspendedAt) return;

  const token = generateToken(32);
  await db.insert(passwordResetTokens).values({
    userId: user.id,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
  });

  const url = `${config.APP_BASE_URL}/reset-password?token=${encodeURIComponent(token)}`;
  const rendered = renderResetPassword(user.locale, url);
  await getEmailProvider().send(toOutgoingEmail(user.email, rendered));

  await logAudit({
    actorUserId: user.id,
    action: 'auth.password_reset_requested',
    resource: 'user',
    resourceId: user.id,
  });
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<void> {
  const strength = checkPasswordStrength(newPassword);
  if (!strength.ok) {
    throw new AppError(ErrorCode.USER_PASSWORD_TOO_WEAK, {
      reasons: strength.reasons,
    });
  }

  const rows = await db
    .select()
    .from(passwordResetTokens)
    .where(eq(passwordResetTokens.tokenHash, sha256(token)))
    .limit(1);
  const record = rows[0];

  if (!record) throw new AppError(ErrorCode.TOKEN_INVALID);
  if (record.consumedAt || record.expiresAt.getTime() < Date.now()) {
    throw new AppError(ErrorCode.TOKEN_EXPIRED);
  }

  const passwordHash = await hashPassword(newPassword);
  await db
    .update(passwordResetTokens)
    .set({ consumedAt: new Date() })
    .where(eq(passwordResetTokens.id, record.id));

  await db
    .update(users)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(users.id, record.userId));

  // Per sicurezza, invalida tutte le sessioni attive.
  await revokeAllUserSessions(record.userId);

  await logAudit({
    actorUserId: record.userId,
    action: 'auth.password_reset',
    resource: 'user',
    resourceId: record.userId,
  });
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  currentSessionId?: string,
): Promise<void> {
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user) throw new AppError(ErrorCode.NOT_FOUND);

  const ok = await verifyPassword(user.passwordHash, currentPassword);
  if (!ok) throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS);

  const strength = checkPasswordStrength(newPassword);
  if (!strength.ok) {
    throw new AppError(ErrorCode.USER_PASSWORD_TOO_WEAK, {
      reasons: strength.reasons,
    });
  }

  const passwordHash = await hashPassword(newPassword);
  await db
    .update(users)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(users.id, userId));

  // Cambiare password invalida le altre sessioni attive (mantiene quella in uso).
  await revokeAllUserSessions(userId, currentSessionId);

  await logAudit({
    actorUserId: userId,
    action: 'auth.password_changed',
    resource: 'user',
    resourceId: userId,
  });
}

/**
 * Cancella l'account e tutti i dati collegati (diritto all'oblio, GDPR).
 * Richiede la password per confermare. La cancellazione a cascata delle FK
 * rimuove letture, eventi, dispositivi, notifiche, condivisioni e consensi.
 */
export async function deleteAccount(
  userId: string,
  password: string,
): Promise<void> {
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user) throw new AppError(ErrorCode.NOT_FOUND);

  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS);

  await revokeAllUserSessions(userId);
  await db.delete(users).where(eq(users.id, userId));

  // La voce di audit resta (actor_user_id verra' impostato a NULL).
  await logAudit({
    action: 'auth.account_deleted',
    resource: 'user',
    resourceId: userId,
  });
}

// --- 2FA TOTP ---------------------------------------------------------------

export async function setupTotp(
  userId: string,
  email: string,
  password: string,
): Promise<{ secret: string; otpauthUrl: string }> {
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user) throw new AppError(ErrorCode.NOT_FOUND);
  if (user.totpEnabled) throw new AppError(ErrorCode.AUTH_2FA_ALREADY_ENABLED);

  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS);

  const secret = authenticator.generateSecret();
  await db
    .update(users)
    .set({ totpSecretEncrypted: encryptString(secret), updatedAt: new Date() })
    .where(eq(users.id, userId));

  const otpauthUrl = authenticator.keyuri(email, APP_NAME, secret);
  return { secret, otpauthUrl };
}

export async function confirmTotp(
  userId: string,
  code: string,
): Promise<{ recoveryCodes: string[] }> {
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user?.totpSecretEncrypted) throw new AppError(ErrorCode.TOKEN_INVALID);
  if (user.totpEnabled) throw new AppError(ErrorCode.AUTH_2FA_ALREADY_ENABLED);

  const secret = decryptString(user.totpSecretEncrypted);
  if (!authenticator.check(code, secret)) {
    throw new AppError(ErrorCode.AUTH_2FA_INVALID);
  }

  await db
    .update(users)
    .set({
      totpEnabled: true,
      totpConfirmedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));

  // Genera 10 codici di recupero monouso.
  await db.delete(recoveryCodes).where(eq(recoveryCodes.userId, userId));
  const codes: string[] = [];
  const values = [];
  for (let i = 0; i < 10; i += 1) {
    const code = generateToken(6).replace(/[-_]/g, '').slice(0, 10).toUpperCase();
    codes.push(code);
    values.push({ userId, codeHash: sha256(code) });
  }
  await db.insert(recoveryCodes).values(values);

  await logAudit({
    actorUserId: userId,
    action: 'auth.2fa_enabled',
    resource: 'user',
    resourceId: userId,
  });

  return { recoveryCodes: codes };
}

export async function disableTotp(
  userId: string,
  password: string,
  code: string,
): Promise<void> {
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user) throw new AppError(ErrorCode.NOT_FOUND);
  if (!user.totpEnabled) throw new AppError(ErrorCode.AUTH_2FA_NOT_ENABLED);

  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS);

  const codeValid = await verifyTotpOrRecovery(user, code);
  if (!codeValid) throw new AppError(ErrorCode.AUTH_2FA_INVALID);

  await db
    .update(users)
    .set({
      totpEnabled: false,
      totpSecretEncrypted: null,
      totpConfirmedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));
  await db.delete(recoveryCodes).where(eq(recoveryCodes.userId, userId));

  await logAudit({
    actorUserId: userId,
    action: 'auth.2fa_disabled',
    resource: 'user',
    resourceId: userId,
  });
}

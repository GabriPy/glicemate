import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, queryClient } from '../../src/db/index.js';
import { runMigrations } from '../../src/db/migrate.js';
import {
  consentRecords,
  emailVerificationTokens,
  insulinDoses,
  sessions,
  userSettings,
  users,
} from '../../src/db/schema/index.js';
import { sha256 } from '../../src/lib/crypto.js';
import { ErrorCode } from '../../src/lib/errors.js';
import {
  deleteAccount,
  register,
  verifyEmail,
} from '../../src/modules/auth/service.js';
import {
  ensureHealthConsent,
  getConsentStatus,
  grantHealthConsent,
  hasActiveHealthConsent,
  revokeHealthConsent,
} from '../../src/modules/consent/service.js';
import { createInsulin } from '../../src/modules/events/service.js';

/**
 * Test di integrazione su PostgreSQL reale per i flussi di registrazione,
 * verifica email, consenso sanitario (concessione e revoca) e cancellazione
 * account. Verificano che il comportamento sia garantito dal backend.
 */

const PASSWORD = 'Glicemate2026';

function tag(): string {
  return crypto.randomUUID().slice(0, 8);
}

async function registerUser(acceptedHealth = true): Promise<string> {
  const t = tag();
  const { userId } = await register(
    {
      email: `reg-${t}@example.test`,
      username: `reg_${t}`,
      password: PASSWORD,
      ageConfirmed: true,
      acceptedTerms: true,
      acceptedPrivacy: true,
      acceptedHealth,
    },
    {},
  );
  return userId;
}

beforeAll(async () => {
  await runMigrations();
});

afterAll(async () => {
  await queryClient.end();
});

describe('registrazione', () => {
  it('rifiuta la registrazione senza il consenso sanitario', async () => {
    const t = tag();
    await expect(
      register(
        {
          email: `nohealth-${t}@example.test`,
          username: `nohealth_${t}`,
          password: PASSWORD,
          ageConfirmed: true,
          acceptedTerms: true,
          acceptedPrivacy: true,
          acceptedHealth: false,
        },
        {},
      ),
    ).rejects.toMatchObject({ code: ErrorCode.CONSENT_REQUIRED });

    // Nessun utente creato.
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, `nohealth-${t}@example.test`));
    expect(rows).toEqual([]);
  });

  it('crea utente, impostazioni, i tre consensi e il token di verifica email', async () => {
    const userId = await registerUser(true);

    const settings = await db
      .select({ id: userSettings.userId })
      .from(userSettings)
      .where(eq(userSettings.userId, userId));
    expect(settings).toHaveLength(1);

    const consents = await db
      .select({ type: consentRecords.type })
      .from(consentRecords)
      .where(eq(consentRecords.userId, userId));
    expect(consents.map((c) => c.type).sort()).toEqual([
      'health',
      'privacy',
      'terms',
    ]);

    const tokens = await db
      .select({ id: emailVerificationTokens.id })
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.userId, userId));
    expect(tokens.length).toBeGreaterThanOrEqual(1);

    // Il consenso sanitario risulta attivo subito dopo la registrazione.
    expect(await hasActiveHealthConsent(userId)).toBe(true);
  });
});

describe('verifica email', () => {
  it('consuma il token: il secondo uso viene rifiutato', async () => {
    const userId = await registerUser();

    // L'invio reale salva solo l'hash: inseriamo un token noto per il test.
    const token = crypto.randomBytes(24).toString('base64url');
    await db.insert(emailVerificationTokens).values({
      userId,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 60_000),
    });

    await verifyEmail(token);

    const rows = await db
      .select({ emailVerifiedAt: users.emailVerifiedAt })
      .from(users)
      .where(eq(users.id, userId));
    expect(rows[0]?.emailVerifiedAt).toBeInstanceOf(Date);

    await expect(verifyEmail(token)).rejects.toMatchObject({
      code: ErrorCode.TOKEN_EXPIRED,
    });
  });
});

describe('consenso sanitario: revoca e riconcessione', () => {
  it('la revoca blocca i nuovi trattamenti e la riconcessione li riabilita', async () => {
    const userId = await registerUser(true);

    // Attivo dopo la registrazione.
    expect(await hasActiveHealthConsent(userId)).toBe(true);
    await expect(ensureHealthConsent(userId)).resolves.toBeUndefined();

    // Revoca: lo storico conserva la data di revoca.
    const revoked = await revokeHealthConsent(userId, '127.0.0.1');
    expect(revoked.granted).toBe(false);
    expect(revoked.revokedAt).not.toBeNull();
    expect(await hasActiveHealthConsent(userId)).toBe(false);
    await expect(ensureHealthConsent(userId)).rejects.toMatchObject({
      code: ErrorCode.CONSENT_REQUIRED,
    });

    const afterRevoke = await getConsentStatus(userId);
    expect(afterRevoke.health.granted).toBe(false);
    expect(
      afterRevoke.history.some(
        (h) => h.type === 'health' && h.revokedAt !== null,
      ),
    ).toBe(true);

    // Riconcessione: torna attivo e lo storico mantiene entrambe le righe.
    const granted = await grantHealthConsent(userId);
    expect(granted.granted).toBe(true);
    expect(await hasActiveHealthConsent(userId)).toBe(true);

    const afterGrant = await getConsentStatus(userId);
    const healthRows = afterGrant.history.filter((h) => h.type === 'health');
    expect(healthRows.length).toBeGreaterThanOrEqual(2);
  });
});

describe('cancellazione account', () => {
  it('rifiuta la cancellazione con password errata', async () => {
    const userId = await registerUser();
    await expect(
      deleteAccount(userId, 'PasswordSbagliata1'),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_INVALID_CREDENTIALS });

    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId));
    expect(rows).toHaveLength(1);
  });

  it('rimuove utente e dati collegati a cascata (consensi, eventi, sessioni)', async () => {
    const userId = await registerUser();
    await createInsulin(userId, { units: 4, kind: 'bolus', takenAt: new Date() });
    await db.insert(sessions).values({
      userId,
      tokenHash: sha256(crypto.randomBytes(16).toString('hex')),
      expiresAt: new Date(Date.now() + 86_400_000),
    });

    await deleteAccount(userId, PASSWORD);

    const user = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId));
    const consents = await db
      .select({ id: consentRecords.id })
      .from(consentRecords)
      .where(eq(consentRecords.userId, userId));
    const doses = await db
      .select({ id: insulinDoses.id })
      .from(insulinDoses)
      .where(eq(insulinDoses.userId, userId));
    const sess = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(eq(sessions.userId, userId));

    expect(user).toEqual([]);
    expect(consents).toEqual([]);
    expect(doses).toEqual([]);
    expect(sess).toEqual([]);
  });
});

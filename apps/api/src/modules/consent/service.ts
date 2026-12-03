import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { consentRecords, type ConsentType } from '../../db/schema/index.js';
import { HEALTH_CONSENT_VERSION } from '../../constants.js';
import { AppError, ErrorCode } from '../../lib/errors.js';
import { logAudit } from '../../lib/audit.js';

export interface ConsentHistoryItem {
  id: string;
  type: ConsentType;
  version: string;
  acceptedAt: Date;
  revokedAt: Date | null;
}

export interface HealthConsentStatus {
  granted: boolean;
  version: string | null;
  grantedAt: Date | null;
  revokedAt: Date | null;
  currentVersion: string;
  /** true se il consenso e' attivo ma riferito a una versione superata. */
  requiresRenewal: boolean;
}

export interface ConsentStatus {
  health: HealthConsentStatus;
  history: ConsentHistoryItem[];
}

type HealthRecord = { version: string; acceptedAt: Date; revokedAt: Date | null };

/**
 * Calcola lo stato del consenso sanitario a partire dalle sue righe storiche.
 * Logica pura (testabile senza database): lo stato "attivo" e' la concessione
 * piu' recente NON revocata; se non esiste, il consenso e' revocato/assente.
 */
export function computeHealthConsentStatus(
  records: HealthRecord[],
  currentVersion: string,
): HealthConsentStatus {
  const active = records
    .filter((r) => r.revokedAt === null)
    .sort((a, b) => b.acceptedAt.getTime() - a.acceptedAt.getTime())[0];

  if (!active) {
    const lastRevoked = records
      .filter((r): r is HealthRecord & { revokedAt: Date } => r.revokedAt !== null)
      .sort((a, b) => b.revokedAt.getTime() - a.revokedAt.getTime())[0];
    return {
      granted: false,
      version: null,
      grantedAt: null,
      revokedAt: lastRevoked?.revokedAt ?? null,
      currentVersion,
      requiresRenewal: false,
    };
  }

  return {
    granted: true,
    version: active.version,
    grantedAt: active.acceptedAt,
    revokedAt: null,
    currentVersion,
    requiresRenewal: active.version !== currentVersion,
  };
}

/** Storico completo dei consensi dell'utente (concessioni e revoche). */
export async function getConsentHistory(userId: string): Promise<ConsentHistoryItem[]> {
  const rows = await db
    .select({
      id: consentRecords.id,
      type: consentRecords.type,
      version: consentRecords.version,
      acceptedAt: consentRecords.acceptedAt,
      revokedAt: consentRecords.revokedAt,
    })
    .from(consentRecords)
    .where(eq(consentRecords.userId, userId))
    .orderBy(desc(consentRecords.acceptedAt));
  return rows;
}

export async function getHealthConsentStatus(userId: string): Promise<HealthConsentStatus> {
  const rows = await db
    .select({
      version: consentRecords.version,
      acceptedAt: consentRecords.acceptedAt,
      revokedAt: consentRecords.revokedAt,
    })
    .from(consentRecords)
    .where(and(eq(consentRecords.userId, userId), eq(consentRecords.type, 'health')));
  return computeHealthConsentStatus(rows, HEALTH_CONSENT_VERSION);
}

/** True se esiste un consenso sanitario attivo (non revocato). */
export async function hasActiveHealthConsent(userId: string): Promise<boolean> {
  const rows = await db
    .select({ id: consentRecords.id })
    .from(consentRecords)
    .where(
      and(
        eq(consentRecords.userId, userId),
        eq(consentRecords.type, 'health'),
        isNull(consentRecords.revokedAt),
      ),
    )
    .limit(1);
  return Boolean(rows[0]);
}

/** Solleva CONSENT_REQUIRED se il consenso sanitario non e' attivo. */
export async function ensureHealthConsent(userId: string): Promise<void> {
  if (!(await hasActiveHealthConsent(userId))) {
    throw new AppError(ErrorCode.CONSENT_REQUIRED);
  }
}

/** Registra una nuova concessione del consenso sanitario. */
export async function grantHealthConsent(
  userId: string,
  ipAddress?: string | null,
): Promise<HealthConsentStatus> {
  await db.insert(consentRecords).values({
    userId,
    type: 'health',
    version: HEALTH_CONSENT_VERSION,
    acceptedAt: new Date(),
    ipAddress: ipAddress ?? null,
  });
  await logAudit({
    actorUserId: userId,
    action: 'consent.health.granted',
    resource: 'consent',
    resourceId: userId,
    ipAddress: ipAddress ?? null,
  });
  return getHealthConsentStatus(userId);
}

/**
 * Revoca il consenso sanitario: valora `revokedAt` sulle concessioni attive,
 * senza cancellare lo storico. Idempotente.
 */
export async function revokeHealthConsent(
  userId: string,
  ipAddress?: string | null,
): Promise<HealthConsentStatus> {
  const revoked = await db
    .update(consentRecords)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(consentRecords.userId, userId),
        eq(consentRecords.type, 'health'),
        isNull(consentRecords.revokedAt),
      ),
    )
    .returning({ id: consentRecords.id });

  if (revoked.length > 0) {
    await logAudit({
      actorUserId: userId,
      action: 'consent.health.revoked',
      resource: 'consent',
      resourceId: userId,
      ipAddress: ipAddress ?? null,
    });
  }
  return getHealthConsentStatus(userId);
}

/** Stato + storico completi, per le impostazioni. */
export async function getConsentStatus(userId: string): Promise<ConsentStatus> {
  const [health, history] = await Promise.all([
    getHealthConsentStatus(userId),
    getConsentHistory(userId),
  ]);
  return { health, history };
}

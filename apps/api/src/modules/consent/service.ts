import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { consentRecords, type ConsentType } from '../../db/schema/index.js';
import {
  HEALTH_CONSENT_VERSION,
  PRIVACY_VERSION,
  TERMS_VERSION,
} from '../../constants.js';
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
  legal: LegalConsentStatus;
  history: ConsentHistoryItem[];
}

export interface LegalVersionStatus {
  version: string | null;
  acceptedAt: Date | null;
  currentVersion: string;
  requiresAcceptance: boolean;
}

export interface LegalConsentStatus {
  terms: LegalVersionStatus;
  privacy: LegalVersionStatus;
  requiresAcceptance: boolean;
}

interface LegalRecord {
  type: 'terms' | 'privacy';
  version: string;
  acceptedAt: Date;
}

/**
 * Stato dei consensi legali (Termini + Privacy). Il confronto con le versioni
 * correnti è ciò che impone la riaccettazione dopo ogni modifica testuale.
 * Funzione pura, testabile senza database.
 */
export function computeLegalConsentStatus(
  records: LegalRecord[],
  currentTermsVersion: string,
  currentPrivacyVersion: string,
): LegalConsentStatus {
  function latest(type: 'terms' | 'privacy'): LegalRecord | undefined {
    return records
      .filter((r) => r.type === type)
      .sort((a, b) => b.acceptedAt.getTime() - a.acceptedAt.getTime())[0];
  }

  const terms = latest('terms');
  const privacy = latest('privacy');
  const termsStatus: LegalVersionStatus = {
    version: terms?.version ?? null,
    acceptedAt: terms?.acceptedAt ?? null,
    currentVersion: currentTermsVersion,
    requiresAcceptance: terms?.version !== currentTermsVersion,
  };
  const privacyStatus: LegalVersionStatus = {
    version: privacy?.version ?? null,
    acceptedAt: privacy?.acceptedAt ?? null,
    currentVersion: currentPrivacyVersion,
    requiresAcceptance: privacy?.version !== currentPrivacyVersion,
  };

  return {
    terms: termsStatus,
    privacy: privacyStatus,
    requiresAcceptance:
      termsStatus.requiresAcceptance || privacyStatus.requiresAcceptance,
  };
}

async function getLegalConsentStatus(userId: string): Promise<LegalConsentStatus> {
  const rows = await db
    .select({
      type: consentRecords.type,
      version: consentRecords.version,
      acceptedAt: consentRecords.acceptedAt,
    })
    .from(consentRecords)
    .where(
      and(
        eq(consentRecords.userId, userId),
        isNull(consentRecords.revokedAt),
      ),
    );

  return computeLegalConsentStatus(
    rows.filter(
      (row): row is LegalRecord =>
        row.type === 'terms' || row.type === 'privacy',
    ),
    TERMS_VERSION,
    PRIVACY_VERSION,
  );
}

/** True se l'utente ha accettato le versioni correnti di Termini e Privacy. */
export async function hasAcceptedCurrentLegal(userId: string): Promise<boolean> {
  const rows = await db
    .select({
      type: consentRecords.type,
      version: consentRecords.version,
    })
    .from(consentRecords)
    .where(
      and(
        eq(consentRecords.userId, userId),
        inArray(consentRecords.type, ['terms', 'privacy']),
        isNull(consentRecords.revokedAt),
      ),
    );

  const latest = new Map<string, string>();
  for (const row of rows) latest.set(row.type, row.version);

  return (
    latest.get('terms') === TERMS_VERSION &&
    latest.get('privacy') === PRIVACY_VERSION
  );
}

/** Registra l'accettazione delle versioni legali correnti, se necessario. */
export async function acceptLegalConsents(
  userId: string,
  ipAddress?: string | null,
): Promise<LegalConsentStatus> {
  const status = await getLegalConsentStatus(userId);
  if (!status.requiresAcceptance) return status;

  const values: {
    userId: string;
    type: 'terms' | 'privacy';
    version: string;
    ipAddress: string | null;
  }[] = [];
  if (status.terms.requiresAcceptance) {
    values.push({
      userId,
      type: 'terms',
      version: TERMS_VERSION,
      ipAddress: ipAddress ?? null,
    });
  }
  if (status.privacy.requiresAcceptance) {
    values.push({
      userId,
      type: 'privacy',
      version: PRIVACY_VERSION,
      ipAddress: ipAddress ?? null,
    });
  }

  await db.insert(consentRecords).values(values);
  await logAudit({
    actorUserId: userId,
    action: 'consent.legal.accepted',
    resource: 'consent',
    resourceId: userId,
    ipAddress: ipAddress ?? null,
    metadata: { terms: TERMS_VERSION, privacy: PRIVACY_VERSION },
  });
  return getLegalConsentStatus(userId);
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
  const [health, legal, history] = await Promise.all([
    getHealthConsentStatus(userId),
    getLegalConsentStatus(userId),
    getConsentHistory(userId),
  ]);
  return { health, legal, history };
}

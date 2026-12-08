import { and, eq, isNotNull, isNull, lt, or } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  alertLogs,
  auditLogs,
  caregiverShares,
  emailVerificationTokens,
  passwordResetTokens,
  securityReports,
  sessions,
  users,
} from '../../db/schema/index.js';
import { config } from '../../config/index.js';
import { runInactivityRetention, type InactivityRetentionResult } from '../retention/index.js';

/**
 * Job periodico di pulizia. Tutte le operazioni sono idempotenti: rieseguirle
 * non produce effetti diversi ne' errori. Il logging riporta SOLO conteggi
 * tecnici, mai contenuti sanitari, email o segreti.
 */
export interface CleanupResult {
  sessions: number;
  emailTokens: number;
  resetTokens: number;
  unverifiedAccounts: number;
  auditLogs: number;
  alertLogs: number;
  caregiverInvites: number;
  securityReports: number;
  inactivity: InactivityRetentionResult;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Istante limite: tutto cio' che e' precedente e' da considerare scaduto. */
export function cutoffDate(days: number, now: Date): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

/**
 * Un account e' candidabile alla rimozione SOLO se non e' MAI stato verificato
 * ed e' piu' vecchio della finestra di retention. La guardia su
 * `emailVerifiedAt` impedisce la cancellazione accidentale di account attivi.
 */
export function isUnverifiedAccountExpired(
  account: { emailVerifiedAt: Date | null; createdAt: Date },
  retentionDays: number,
  now: Date,
): boolean {
  if (account.emailVerifiedAt) return false;
  return account.createdAt.getTime() < cutoffDate(retentionDays, now).getTime();
}

/** Elimina le sessioni scadute o revocate. */
export async function deleteExpiredSessions(now: Date = new Date()): Promise<number> {
  const rows = await db
    .delete(sessions)
    .where(or(lt(sessions.expiresAt, now), isNotNull(sessions.revokedAt)))
    .returning({ id: sessions.id });
  return rows.length;
}

/** Elimina i token di verifica email scaduti o gia' consumati. */
export async function deleteExpiredEmailTokens(now: Date = new Date()): Promise<number> {
  const rows = await db
    .delete(emailVerificationTokens)
    .where(or(lt(emailVerificationTokens.expiresAt, now), isNotNull(emailVerificationTokens.consumedAt)))
    .returning({ id: emailVerificationTokens.id });
  return rows.length;
}

/** Elimina i token di reset password scaduti o gia' consumati. */
export async function deleteExpiredResetTokens(now: Date = new Date()): Promise<number> {
  const rows = await db
    .delete(passwordResetTokens)
    .where(or(lt(passwordResetTokens.expiresAt, now), isNotNull(passwordResetTokens.consumedAt)))
    .returning({ id: passwordResetTokens.id });
  return rows.length;
}

/**
 * Elimina gli account registrati ma mai verificati dopo la finestra di
 * retention. La cancellazione a cascata rimuove sessioni, token, impostazioni
 * e consensi collegati. NON tocca mai account con email verificata.
 */
export async function deleteUnverifiedAccounts(
  retentionDays: number = config.UNVERIFIED_ACCOUNT_RETENTION_DAYS,
  now: Date = new Date(),
): Promise<number> {
  const rows = await db
    .delete(users)
    .where(
      and(
        isNull(users.emailVerifiedAt),
        lt(users.createdAt, cutoffDate(retentionDays, now)),
      ),
    )
    .returning({ id: users.id });
  return rows.length;
}

/** Elimina gli audit log piu' vecchi della finestra di retention. */
export async function deleteOldAuditLogs(
  retentionDays: number = config.AUDIT_LOG_RETENTION_DAYS,
  now: Date = new Date(),
): Promise<number> {
  const rows = await db
    .delete(auditLogs)
    .where(lt(auditLogs.createdAt, cutoffDate(retentionDays, now)))
    .returning({ id: auditLogs.id });
  return rows.length;
}

/** Elimina lo storico avvisi piu' vecchio della finestra di retention. */
export async function deleteOldAlertLogs(
  retentionDays: number = config.ALERT_LOG_RETENTION_DAYS,
  now: Date = new Date(),
): Promise<number> {
  const rows = await db
    .delete(alertLogs)
    .where(lt(alertLogs.createdAt, cutoffDate(retentionDays, now)))
    .returning({ id: alertLogs.id });
  return rows.length;
}

/** Elimina le segnalazioni di sicurezza più vecchie della retention. */
export async function deleteOldSecurityReports(
  retentionDays: number = config.SECURITY_REPORT_RETENTION_DAYS,
  now: Date = new Date(),
): Promise<number> {
  const rows = await db
    .delete(securityReports)
    .where(lt(securityReports.createdAt, cutoffDate(retentionDays, now)))
    .returning({ id: securityReports.id });
  return rows.length;
}

/** Elimina gli inviti caregiver rimasti in attesa e ormai scaduti. */
export async function deleteExpiredCaregiverInvites(now: Date = new Date()): Promise<number> {
  const rows = await db
    .delete(caregiverShares)
    .where(and(eq(caregiverShares.status, 'pending'), lt(caregiverShares.expiresAt, now)))
    .returning({ id: caregiverShares.id });
  return rows.length;
}

/** Esegue una passata completa di pulizia. Idempotente. */
export async function runCleanupOnce(
  log?: (message: string) => void,
): Promise<CleanupResult> {
  const now = new Date();
  const result: CleanupResult = {
    sessions: await deleteExpiredSessions(now),
    emailTokens: await deleteExpiredEmailTokens(now),
    resetTokens: await deleteExpiredResetTokens(now),
    unverifiedAccounts: await deleteUnverifiedAccounts(
      config.UNVERIFIED_ACCOUNT_RETENTION_DAYS,
      now,
    ),
    auditLogs: await deleteOldAuditLogs(config.AUDIT_LOG_RETENTION_DAYS, now),
    alertLogs: await deleteOldAlertLogs(config.ALERT_LOG_RETENTION_DAYS, now),
    caregiverInvites: await deleteExpiredCaregiverInvites(now),
    securityReports: await deleteOldSecurityReports(
      config.SECURITY_REPORT_RETENTION_DAYS,
      now,
    ),
    inactivity: await runInactivityRetention(now),
  };

  // Solo conteggi: nessun dato sanitario, nessun segreto, nessuna email.
  log?.(
    `[cleanup] sessioni=${result.sessions} token_email=${result.emailTokens} ` +
      `token_reset=${result.resetTokens} account_non_verificati=${result.unverifiedAccounts} ` +
      `audit_log=${result.auditLogs} alert_log=${result.alertLogs} ` +
      `inviti_caregiver=${result.caregiverInvites} security_report=${result.securityReports} ` +
      `inattivi_pausati=${result.inactivity.paused} inattivi_avvisati=${result.inactivity.warned} ` +
      `inattivi_ultimo_avviso=${result.inactivity.finalWarned} inattivi_cancellati=${result.inactivity.deleted}`,
  );

  return result;
}

/**
 * Avvia il job periodico di pulizia. Restituisce una funzione per fermarlo
 * (usata allo shutdown). Evita sovrapposizioni tra esecuzioni.
 */
export function startCleanupScheduler(log: (message: string) => void): () => void {
  const intervalMs = config.CLEANUP_INTERVAL_MINUTES * 60_000;
  let running = false;

  const tick = async (): Promise<void> => {
    if (running) return;
    running = true;
    try {
      await runCleanupOnce(log);
    } catch (err) {
      log(
        `Scheduler pulizia: errore imprevisto: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    } finally {
      running = false;
    }
  };

  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}

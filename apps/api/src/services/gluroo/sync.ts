import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { glurooAccounts, glucoseReadings, users } from '../../db/schema/index.js';
import { decryptString, encryptString } from '../../lib/crypto.js';
import { AppError, ErrorCode } from '../../lib/errors.js';
import { config } from '../../config/index.js';
import { hasActiveHealthConsent } from '../../modules/consent/service.js';
import {
  fetchEntries,
  GlurooError,
  type GlurooCredentials,
} from './client.js';

/** Quante letture richiedere a ogni sync (24h a 5 min = 288). */
const SYNC_FETCH_COUNT = 288;

export function encryptCredentials(creds: GlurooCredentials): string {
  return encryptString(JSON.stringify(creds));
}

export function decryptCredentials(encrypted: string): GlurooCredentials {
  return JSON.parse(decryptString(encrypted)) as GlurooCredentials;
}

export interface SyncResult {
  inserted: number;
}

/**
 * Sincronizza le letture di un utente dal provider e le salva in cache.
 * Aggiorna lo stato del sync (ok/errore) e propaga un AppError tipizzato.
 */
export async function syncAccount(userId: string): Promise<SyncResult> {
  // Nessuna nuova acquisizione di dati sanitari senza consenso esplicito attivo.
  if (!(await hasActiveHealthConsent(userId))) {
    throw new AppError(ErrorCode.CONSENT_REQUIRED);
  }

  const rows = await db
    .select()
    .from(glurooAccounts)
    .where(eq(glurooAccounts.userId, userId))
    .limit(1);

  const account = rows[0];
  if (!account) throw new AppError(ErrorCode.GLUROO_NOT_CONFIGURED);

  const creds = decryptCredentials(account.credentialsEncrypted);

  let entries;
  try {
    entries = await fetchEntries(account.baseUrl, creds, SYNC_FETCH_COUNT);
  } catch (err) {
    const kind = err instanceof GlurooError ? err.kind : 'network';
    await db
      .update(glurooAccounts)
      .set({
        lastSyncAt: new Date(),
        lastSyncStatus: 'error',
        lastSyncError: kind,
        updatedAt: new Date(),
      })
      .where(eq(glurooAccounts.userId, userId));

    throw new AppError(
      kind === 'auth' ? ErrorCode.GLUROO_AUTH_FAILED : ErrorCode.GLUROO_UNAVAILABLE,
    );
  }

  const inserted = entries.length
    ? await db
        .insert(glucoseReadings)
        .values(
          entries.map((e) => ({
            userId,
            valueMgdl: e.valueMgdl,
            trend: e.trend,
            measuredAt: e.measuredAt,
          })),
        )
        .onConflictDoNothing({
          target: [glucoseReadings.userId, glucoseReadings.measuredAt],
        })
        .returning({ id: glucoseReadings.id })
    : [];

  await db
    .update(glurooAccounts)
    .set({
      lastSyncAt: new Date(),
      lastSyncStatus: 'ok',
      lastSyncError: null,
      updatedAt: new Date(),
    })
    .where(eq(glurooAccounts.userId, userId));

  return { inserted: inserted.length };
}

/**
 * Avvia il job periodico che sincronizza tutte le connessioni abilitate.
 * Restituisce una funzione per fermarlo (usata allo shutdown).
 */
export function startGlurooSyncScheduler(
  log: (message: string) => void,
): () => void {
  const intervalMs = config.GLUROO_SYNC_INTERVAL_MINUTES * 60_000;
  let running = false;

  const tick = async (): Promise<void> => {
    if (running) return; // evita sovrapposizioni
    running = true;
    try {
      const accounts = await db
        .select({ userId: glurooAccounts.userId })
        .from(glurooAccounts)
        .innerJoin(users, eq(users.id, glurooAccounts.userId))
        .where(
          and(
            eq(glurooAccounts.enabled, true),
            isNull(users.inactivityPausedAt),
          ),
        );

      for (const { userId } of accounts) {
        try {
          await syncAccount(userId);
        } catch (err) {
          log(
            `Sync Gluroo fallita per utente ${userId}: ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        }
      }
    } catch (err) {
      log(
        `Scheduler Gluroo: errore imprevisto: ${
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

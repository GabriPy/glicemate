import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  glurooAccounts,
  glucoseReadings,
  userSettings,
  DEFAULT_GLUCOSE_RANGES,
  type GlucoseRanges,
} from '../../db/schema/index.js';
import { classifyGlucose, type GlucoseBand } from '../../lib/glucose.js';

export interface ConnectionStatus {
  connected: boolean;
  baseUrl: string | null;
  enabled: boolean;
  lastSyncAt: Date | null;
  lastSyncStatus: string | null;
  lastSyncError: string | null;
}

/** Stato della connessione al provider, senza esporre le credenziali. */
export async function getConnection(userId: string): Promise<ConnectionStatus> {
  const rows = await db
    .select({
      baseUrl: glurooAccounts.baseUrl,
      enabled: glurooAccounts.enabled,
      lastSyncAt: glurooAccounts.lastSyncAt,
      lastSyncStatus: glurooAccounts.lastSyncStatus,
      lastSyncError: glurooAccounts.lastSyncError,
    })
    .from(glurooAccounts)
    .where(eq(glurooAccounts.userId, userId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return {
      connected: false,
      baseUrl: null,
      enabled: false,
      lastSyncAt: null,
      lastSyncStatus: null,
      lastSyncError: null,
    };
  }

  return { connected: true, ...row };
}

export interface ReadingRow {
  id: string;
  valueMgdl: number;
  trend: string | null;
  measuredAt: Date;
}

/** Letture in cache per l'utente, dalla piu' recente. */
export async function getReadings(
  userId: string,
  opts: { from?: Date; to?: Date; limit: number },
): Promise<ReadingRow[]> {
  const conditions = [eq(glucoseReadings.userId, userId)];
  if (opts.from) conditions.push(gte(glucoseReadings.measuredAt, opts.from));
  if (opts.to) conditions.push(lte(glucoseReadings.measuredAt, opts.to));

  return db
    .select({
      id: glucoseReadings.id,
      valueMgdl: glucoseReadings.valueMgdl,
      trend: glucoseReadings.trend,
      measuredAt: glucoseReadings.measuredAt,
    })
    .from(glucoseReadings)
    .where(and(...conditions))
    .orderBy(desc(glucoseReadings.measuredAt))
    .limit(opts.limit);
}

/**
 * Tutte le letture in una finestra, paginando lato DB.
 * Serve per 24h ad alta frequenza ed export: `getReadings` da solo si ferma
 * al limite della singola query.
 */
export async function getReadingsWindow(
  userId: string,
  from: Date,
  to: Date,
  pageLimit = 2016,
  maxPages = 20,
): Promise<ReadingRow[]> {
  const byId = new Map<string, ReadingRow>();
  let cursor = to;

  for (let page = 0; page < maxPages; page += 1) {
    const rows = await getReadings(userId, { from, to: cursor, limit: pageLimit });
    for (const row of rows) byId.set(row.id, row);

    if (rows.length < pageLimit) break;
    const oldest = rows[rows.length - 1];
    if (!oldest) break;
    const next = new Date(oldest.measuredAt.getTime() - 1);
    if (next.getTime() <= from.getTime() || next >= cursor) break;
    cursor = next;
  }

  return [...byId.values()].sort(
    (a, b) => b.measuredAt.getTime() - a.measuredAt.getTime(),
  );
}

/** Fasce glicemiche dell'utente (o i default clinici). */
export async function getRanges(userId: string): Promise<GlucoseRanges> {
  const rows = await db
    .select({ glucoseRanges: userSettings.glucoseRanges })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  return rows[0]?.glucoseRanges ?? DEFAULT_GLUCOSE_RANGES;
}

/** Ultima lettura + fascia clinica, per la dashboard. */
export async function getLatest(
  userId: string,
): Promise<{ reading: ReadingRow; band: GlucoseBand } | null> {
  const [reading] = await getReadings(userId, { limit: 1 });
  if (!reading) return null;
  const ranges = await getRanges(userId);
  return { reading, band: classifyGlucose(reading.valueMgdl, ranges) };
}

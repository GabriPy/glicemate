import { apiRequest } from '@/lib/api';

export interface ConnectionStatus {
  connected: boolean;
  baseUrl: string | null;
  enabled: boolean;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  lastSyncError: string | null;
}

export interface Reading {
  id: string;
  valueMgdl: number;
  trend: string | null;
  measuredAt: string;
}

export type GlucoseBand = 'very_low' | 'low' | 'in_range' | 'high' | 'very_high';

export interface SyncResult {
  ok: boolean;
  inserted?: number;
}

export interface ConnectionPayload {
  baseUrl: string;
  token?: string;
  apiSecretHeader?: string;
  username?: string;
  password?: string;
}

export const glucoseApi = {  getConnection: () =>
    apiRequest<{ connection: ConnectionStatus }>('/glucose/connection'),

  saveConnection: (payload: ConnectionPayload) =>
    apiRequest<{ connection: ConnectionStatus; sync: SyncResult }>(
      '/glucose/connection',
      { method: 'PUT', body: payload },
    ),

  deleteConnection: () =>
    apiRequest<{ ok: true }>('/glucose/connection', { method: 'DELETE' }),

  sync: () => apiRequest<{ sync: SyncResult }>('/glucose/sync', { method: 'POST' }),

  readings: (params: { from?: string; to?: string; limit?: number } = {}) => {
    const search = new URLSearchParams();
    if (params.from) search.set('from', params.from);
    if (params.to) search.set('to', params.to);
    if (params.limit) search.set('limit', String(params.limit));
    const qs = search.toString();
    return apiRequest<{ readings: Reading[] }>(
      `/glucose/readings${qs ? `?${qs}` : ''}`,
    );
  },

  latest: () =>
    apiRequest<{ latest: { reading: Reading; band: GlucoseBand } | null }>(
      '/glucose/latest',
    ),
};

const READINGS_PAGE_LIMIT = 2016;

/**
 * Scarica tutte le letture in una finestra, paginando con `to`.
 * L'API restituisce al massimo 2016 righe per richiesta: senza paginazione
 * una finestra di 24h ad alta frequenza verrebbe troncata.
 */
export async function fetchReadingsWindow(
  fromIso: string,
  toIso: string,
): Promise<Reading[]> {
  const fromTime = new Date(fromIso).getTime();
  let cursor = new Date(toIso);
  const byId = new Map<string, Reading>();

  for (let page = 0; page < 20; page += 1) {
    const result = await glucoseApi.readings({
      from: fromIso,
      to: cursor.toISOString(),
      limit: READINGS_PAGE_LIMIT,
    });
    for (const reading of result.readings) byId.set(reading.id, reading);

    if (result.readings.length < READINGS_PAGE_LIMIT) break;
    const oldest = result.readings[result.readings.length - 1];
    if (!oldest) break;

    const next = new Date(new Date(oldest.measuredAt).getTime() - 1);
    if (next.getTime() <= fromTime || next >= cursor) break;
    cursor = next;
  }

  return [...byId.values()].sort(
    (a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime(),
  );
}

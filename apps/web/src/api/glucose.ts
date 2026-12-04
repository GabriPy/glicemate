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

export const glucoseApi = {
  getConnection: () =>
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

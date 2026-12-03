import { apiRequest } from '@/lib/api';

export type DeviceKind = 'sensor' | 'pen';
export type DeviceStatus = 'active' | 'expiring' | 'expired' | 'ended';

export interface Device {
  id: string;
  kind: string;
  label: string | null;
  startedAt: string;
  durationDays: number;
  endedAt: string | null;
  note: string | null;
  expiresAt: string;
  daysLeft: number;
  status: DeviceStatus;
}

export interface DeviceDefaults {
  sensor: number;
  pen: number;
}

export interface DevicePayload {
  kind: DeviceKind;
  label?: string;
  startedAt: string;
  durationDays?: number;
  note?: string;
}

export const devicesApi = {
  list: (params: { kind?: DeviceKind; activeOnly?: boolean; limit?: number } = {}) => {
    const search = new URLSearchParams();
    if (params.kind) search.set('kind', params.kind);
    if (params.activeOnly) search.set('activeOnly', 'true');
    if (params.limit) search.set('limit', String(params.limit));
    const qs = search.toString();
    return apiRequest<{ devices: Device[]; defaults: DeviceDefaults }>(
      `/devices${qs ? `?${qs}` : ''}`,
    );
  },

  create: (payload: DevicePayload) =>
    apiRequest<{ device: Device }>('/devices', { method: 'POST', body: payload }),

  update: (id: string, payload: Partial<DevicePayload> & { endedAt?: string | null }) =>
    apiRequest<{ device: Device }>(`/devices/${id}`, {
      method: 'PATCH',
      body: payload,
    }),

  end: (id: string) =>
    apiRequest<{ device: Device }>(`/devices/${id}/end`, { method: 'POST' }),

  remove: (id: string) =>
    apiRequest<{ ok: true }>(`/devices/${id}`, { method: 'DELETE' }),
};

import { apiRequest } from '@/lib/api';
import type { GlucoseBand, Reading } from '@/api/glucose';
import type { GlucoseRanges } from '@/api/settings';
import type { TimelineItem } from '@/api/events';
import type { Device } from '@/api/devices';

export interface CaregiverRef {
  username: string;
  displayName: string | null;
}

export interface OutgoingShare {
  id: string;
  invitedEmail: string;
  status: 'pending' | 'accepted' | 'revoked';
  createdAt: string;
  acceptedAt: string | null;
  expiresAt: string;
  caregiver: CaregiverRef | null;
}

export interface IncomingShare {
  id: string;
  ownerUserId: string;
  owner: CaregiverRef;
  acceptedAt: string | null;
}

export interface SharedOverview {
  owner: CaregiverRef;
  ranges: GlucoseRanges;
  latest: { reading: Reading; band: GlucoseBand } | null;
  readings: Reading[];
  timeline: TimelineItem[];
  devices: Device[];
}

export interface InvitePreview {
  email: string;
  ownerUserId: string;
  owner: CaregiverRef;
  expiresAt: string;
  existingUser: boolean;
}

export interface AccessLogEntry {
  id: string;
  at: string;
  actor: CaregiverRef | null;
}

export const sharingApi = {
  /** Dettagli pubblici dell'invito (token come segreto). */
  invitePreview: (token: string) =>
    apiRequest<{ invite: InvitePreview }>(
      `/sharing/invite?token=${encodeURIComponent(token)}`,
    ),

  listOutgoing: () => apiRequest<{ shares: OutgoingShare[] }>('/sharing/outgoing'),

  listIncoming: () => apiRequest<{ shares: IncomingShare[] }>('/sharing/incoming'),

  accessLog: () => apiRequest<{ entries: AccessLogEntry[] }>('/sharing/access-log'),

  leave: (id: string) =>
    apiRequest<{ ok: true }>(`/sharing/incoming/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  invite: (email: string) =>
    apiRequest<{ share: OutgoingShare }>('/sharing/invite', {
      method: 'POST',
      body: { email },
    }),

  revoke: (id: string) =>
    apiRequest<{ ok: true }>(`/sharing/outgoing/${id}`, { method: 'DELETE' }),

  accept: (token: string) =>
    apiRequest<{ ownerUserId: string }>('/sharing/accept', {
      method: 'POST',
      body: { token },
    }),

  view: (ownerId: string) =>
    apiRequest<{ overview: SharedOverview }>(`/sharing/view/${ownerId}`),

  /** Scarica l'export completo dei dati come file JSON. */
  exportData: async (): Promise<void> => {
    const data = await apiRequest<unknown>('/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'glicemate-export.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};

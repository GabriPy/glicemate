import { apiRequest } from '@/lib/api';

export interface HealthConsentStatus {
  granted: boolean;
  version: string | null;
  grantedAt: string | null;
  revokedAt: string | null;
  currentVersion: string;
  requiresRenewal: boolean;
}

export interface ConsentHistoryItem {
  id: string;
  type: 'terms' | 'privacy' | 'health';
  version: string;
  acceptedAt: string;
  revokedAt: string | null;
}

export interface LegalVersionStatus {
  version: string | null;
  acceptedAt: string | null;
  currentVersion: string;
  requiresAcceptance: boolean;
}

export interface LegalConsentStatus {
  terms: LegalVersionStatus;
  privacy: LegalVersionStatus;
  requiresAcceptance: boolean;
}

export interface ConsentStatus {
  health: HealthConsentStatus;
  legal: LegalConsentStatus;
  history: ConsentHistoryItem[];
}

export const consentApi = {
  get: () => apiRequest<ConsentStatus>('/consent'),
  grant: () =>
    apiRequest<{ health: HealthConsentStatus }>('/consent/health', { method: 'POST' }),
  revoke: () =>
    apiRequest<{ health: HealthConsentStatus }>('/consent/health', { method: 'DELETE' }),
  acceptLegal: () =>
    apiRequest<{ legal: LegalConsentStatus }>('/consent/legal', { method: 'POST' }),
};

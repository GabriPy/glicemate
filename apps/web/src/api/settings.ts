import { apiRequest } from '@/lib/api';

export type GlucoseUnit = 'mg_dl' | 'mmol_l';
export type ThemeSetting = 'light' | 'dark' | 'system';

export interface GlucoseRanges {
  veryLow: number;
  low: number;
  high: number;
  veryHigh: number;
}

export interface UserSettings {
  userId: string;
  locale: string;
  timezone: string;
  glucoseUnit: GlucoseUnit;
  theme: ThemeSetting;
  glucoseRanges: GlucoseRanges;
  sensorWearDaysDefault: number;
  penOpenShelfLifeDaysDefault: number;
  setupDismissedAt: string | null;
}

export interface SetupState {
  dismissedAt: string | null;
  steps: {
    ranges: boolean;
    caregiver: boolean;
    device: boolean;
  };
  completedCount: number;
  total: number;
  completed: boolean;
}

export interface UpdateSettingsPayload {
  locale?: string;
  timezone?: string;
  glucoseUnit?: GlucoseUnit;
  theme?: ThemeSetting;
  glucoseRanges?: GlucoseRanges;
  sensorWearDaysDefault?: number;
  penOpenShelfLifeDaysDefault?: number;
}

export const settingsApi = {
  get: () => apiRequest<{ settings: UserSettings }>('/settings'),
  update: (payload: UpdateSettingsPayload) =>
    apiRequest<{ settings: UserSettings }>('/settings', { method: 'PATCH', body: payload }),
  resetRanges: () =>
    apiRequest<{ settings: UserSettings }>('/settings/ranges/reset', { method: 'POST' }),

  setup: () => apiRequest<SetupState>('/settings/setup'),

  dismissSetup: () =>
    apiRequest<SetupState>('/settings/setup/dismiss', { method: 'POST' }),

  resetSetup: () =>
    apiRequest<SetupState>('/settings/setup/reset', { method: 'POST' }),
};

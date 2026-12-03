import { apiRequest } from '@/lib/api';

export interface NotificationPreferences {
  pushEnabled: boolean;
  emailAlertsEnabled: boolean;
  alertCooldownMinutes: number;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

export interface NotificationsState {
  preferences: NotificationPreferences;
  subscriptions: number;
  pushConfigured: boolean;
  vapidPublicKey: string | null;
}

export interface UpdateNotificationsPayload {
  pushEnabled?: boolean;
  emailAlertsEnabled?: boolean;
  alertCooldownMinutes?: number;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export interface TestResult {
  push: number;
  email: boolean;
}

export const notificationsApi = {
  get: () => apiRequest<NotificationsState>('/notifications'),

  update: (payload: UpdateNotificationsPayload) =>
    apiRequest<{ preferences: NotificationPreferences }>('/notifications', {
      method: 'PATCH',
      body: payload,
    }),

  subscribe: (payload: PushSubscriptionPayload) =>
    apiRequest<{ ok: true }>('/notifications/subscriptions', {
      method: 'POST',
      body: payload,
    }),

  unsubscribe: (endpoint: string) =>
    apiRequest<{ ok: true }>('/notifications/subscriptions', {
      method: 'DELETE',
      body: { endpoint },
    }),

  test: () => apiRequest<{ test: TestResult }>('/notifications/test', { method: 'POST' }),
};

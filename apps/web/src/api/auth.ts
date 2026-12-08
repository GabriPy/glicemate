import { apiRequest } from '@/lib/api';

export interface PublicUser {
  id: string;
  email: string;
  pendingEmail: string | null;
  username: string;
  displayName: string | null;
  role: 'owner' | 'caregiver';
  locale: string;
  timezone: string;
  emailVerified: boolean;
  totpEnabled: boolean;
}

export interface RegisterPayload {
  email: string;
  username: string;
  password: string;
  displayName?: string;
  ageConfirmed: boolean;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  acceptedHealth: boolean;
  locale?: string;
}

export interface RegisterCaregiverPayload {
  token: string;
  email: string;
  password: string;
  ageConfirmed: boolean;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
  totpCode?: string;
}

export interface AuthSession {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  current: boolean;
}

export const authApi = {
  me: () => apiRequest<{ user: PublicUser | null }>('/auth/me'),

  updateProfile: (displayName: string | null) =>
    apiRequest<{ user: PublicUser }>('/auth/profile', {
      method: 'PATCH',
      body: { displayName },
    }),

  changeEmail: (email: string, password: string) =>
    apiRequest<{ pendingEmail: string }>('/auth/change-email', {
      method: 'POST',
      body: { email, password },
    }),

  upgradeOwner: (acceptedHealth: boolean) =>
    apiRequest<{ user: PublicUser }>('/auth/upgrade-owner', {
      method: 'POST',
      body: { acceptedHealth },
    }),

  register: (payload: RegisterPayload) =>
    apiRequest<{ ok: true }>('/auth/register', { method: 'POST', body: payload }),

  registerCaregiver: (payload: RegisterCaregiverPayload) =>
    apiRequest<{ user: PublicUser }>('/auth/register-caregiver', {
      method: 'POST',
      body: payload,
    }),

  login: (payload: LoginPayload) =>
    apiRequest<{ user: PublicUser }>('/auth/login', { method: 'POST', body: payload }),

  logout: () => apiRequest<{ ok: true }>('/auth/logout', { method: 'POST' }),

  sessions: () => apiRequest<{ sessions: AuthSession[] }>('/auth/sessions'),

  revokeSession: (id: string) =>
    apiRequest<{ ok: true; current: boolean }>(`/auth/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  revokeOtherSessions: () =>
    apiRequest<{ ok: true }>('/auth/sessions', { method: 'DELETE' }),

  verifyEmail: (token: string) =>
    apiRequest<{ ok: true }>('/auth/verify-email', {
      method: 'POST',
      body: { token },
    }),

  resendVerification: (email: string) =>
    apiRequest<{ ok: true }>('/auth/resend-verification', {
      method: 'POST',
      body: { email },
    }),

  forgotPassword: (email: string) =>
    apiRequest<{ ok: true }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    }),

  resetPassword: (token: string, password: string) =>
    apiRequest<{ ok: true }>('/auth/reset-password', {
      method: 'POST',
      body: { token, password },
    }),

  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ ok: true }>('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    }),

  setup2fa: (password: string) =>
    apiRequest<{ secret: string; otpauthUrl: string }>('/auth/2fa/setup', {
      method: 'POST',
      body: { password },
    }),

  confirm2fa: (code: string) =>
    apiRequest<{ recoveryCodes: string[] }>('/auth/2fa/confirm', {
      method: 'POST',
      body: { code },
    }),

  disable2fa: (password: string, code: string) =>
    apiRequest<{ ok: true }>('/auth/2fa/disable', {
      method: 'POST',
      body: { password, code },
    }),

  deleteAccount: (password: string) =>
    apiRequest<{ ok: true }>('/auth/account', {
      method: 'DELETE',
      body: { password },
    }),
};

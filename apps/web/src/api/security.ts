import { apiRequest } from '@/lib/api';

export interface SecurityReportPayload {
  name?: string;
  email: string;
  category: 'auth' | 'data' | 'xss' | 'ssrf' | 'availability' | 'other';
  subject: string;
  description: string;
  affectedUrl?: string;
  steps?: string;
  privacyAccepted: true;
}

export const securityApi = {
  report: (payload: SecurityReportPayload) =>
    apiRequest<{ ok: true }>('/security/report', {
      method: 'POST',
      body: payload,
    }),
};

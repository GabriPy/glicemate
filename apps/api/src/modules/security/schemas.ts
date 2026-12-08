import { z } from 'zod';

export const securityReportSchema = z.object({
  name: z.string().trim().max(80).optional(),
  email: z.string().trim().email().max(255),
  category: z.enum(['auth', 'data', 'xss', 'ssrf', 'availability', 'other']),
  subject: z.string().trim().min(5).max(120),
  description: z.string().trim().min(20).max(5000),
  affectedUrl: z.string().trim().url().max(500).optional(),
  steps: z.string().trim().max(3000).optional(),
  privacyAccepted: z.literal(true),
});

export type SecurityReportBody = z.infer<typeof securityReportSchema>;

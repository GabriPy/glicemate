import { z } from 'zod';

export const inviteCaregiverSchema = z.object({
  email: z.string().email(),
});

export const acceptInviteSchema = z.object({
  token: z.string().min(1),
});

export const invitePreviewQuerySchema = z.object({
  token: z.string().min(10).max(200),
});

export type InviteCaregiverInput = z.infer<typeof inviteCaregiverSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;

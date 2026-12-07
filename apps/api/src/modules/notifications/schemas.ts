import { z } from 'zod';

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Formato ora non valido');

export const updateNotificationsSchema = z.object({
  pushEnabled: z.boolean().optional(),
  emailAlertsEnabled: z.boolean().optional(),
  alertCooldownMinutes: z.number().int().min(5).max(1440).optional(),
  quietHoursStart: hhmm.nullable().optional(),
  quietHoursEnd: hhmm.nullable().optional(),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export const deleteSubscriptionSchema = z.object({
  endpoint: z.string().min(1),
});

export const snoozeSchema = z.object({
  minutes: z.number().int().min(1).max(1440),
});

export type UpdateNotificationsInput = z.infer<typeof updateNotificationsSchema>;
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

import { z } from 'zod';

const rangesSchema = z
  .object({
    veryLow: z.number().min(20).max(300),
    low: z.number().min(20).max(300),
    high: z.number().min(20).max(400),
    veryHigh: z.number().min(20).max(500),
  })
  .refine((r) => r.veryLow < r.low, {
    message: 'RANGES_ORDER_VERY_LOW',
    path: ['veryLow'],
  })
  .refine((r) => r.low < r.high, {
    message: 'RANGES_ORDER_LOW',
    path: ['low'],
  })
  .refine((r) => r.high < r.veryHigh, {
    message: 'RANGES_ORDER_HIGH',
    path: ['high'],
  });

export const updateSettingsSchema = z.object({
  locale: z.string().max(5).optional(),
  timezone: z.string().max(64).optional(),
  glucoseUnit: z.enum(['mg_dl', 'mmol_l']).optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
  glucoseRanges: rangesSchema.optional(),
  sensorWearDaysDefault: z.number().int().min(1).max(90).optional(),
  penOpenShelfLifeDaysDefault: z.number().int().min(1).max(365).optional(),
});

export type UpdateSettingsBody = z.infer<typeof updateSettingsSchema>;

import { z } from 'zod';

export const deviceKindSchema = z.enum(['sensor', 'pen']);

export const createDeviceSchema = z.object({
  kind: deviceKindSchema,
  label: z.string().max(100).optional(),
  startedAt: z.string().datetime(),
  // Se assente, si applica il default dell'utente (durata sensore / vita penna).
  durationDays: z.number().int().min(1).max(365).optional(),
  note: z.string().max(500).optional(),
});
export const updateDeviceSchema = createDeviceSchema.partial().extend({
  endedAt: z.string().datetime().nullable().optional(),
});

export const deviceQuerySchema = z.object({
  kind: deviceKindSchema.optional(),
  // I query string sono testuali: interpretiamo esplicitamente "true"/"false".
  activeOnly: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => v === true || v === 'true'),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export type DeviceQuery = z.infer<typeof deviceQuerySchema>;

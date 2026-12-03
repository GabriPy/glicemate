import { z } from 'zod';

const takenAtSchema = z.string().datetime();

export const insulinKindSchema = z.enum(['bolus', 'basal', 'correction', 'other']);

export const createInsulinSchema = z.object({
  units: z.number().positive().max(200),
  kind: insulinKindSchema.default('bolus'),
  note: z.string().max(500).optional(),
  takenAt: takenAtSchema,
});
export const updateInsulinSchema = createInsulinSchema.partial();

export const createCarbSchema = z.object({
  grams: z.number().int().min(1).max(1000),
  note: z.string().max(500).optional(),
  takenAt: takenAtSchema,
});
export const updateCarbSchema = createCarbSchema.partial();

export const createNoteSchema = z.object({
  text: z.string().min(1).max(2000),
  takenAt: takenAtSchema,
});
export const updateNoteSchema = createNoteSchema.partial();

/** Filtri temporali condivisi dalle liste evento. */
export const rangeQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(200),
});

export type RangeQuery = z.infer<typeof rangeQuerySchema>;

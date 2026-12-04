import { z } from 'zod';

/** Configurazione della connessione al provider glicemico. */
export const upsertConnectionSchema = z.object({
  baseUrl: z.string().url().max(500),
  token: z.string().max(1000).optional(),
  apiSecretHeader: z.string().max(1000).optional(),
  username: z.string().max(200).optional(),
  password: z.string().max(1000).optional(),
});

export type UpsertConnectionBody = z.infer<typeof upsertConnectionSchema>;

/** Filtri per la lettura delle glicemie in cache. */
export const readingsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(2016).default(288),
});

export type ReadingsQuery = z.infer<typeof readingsQuerySchema>;

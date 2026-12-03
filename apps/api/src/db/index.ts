import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { config } from '../config/index.js';
import * as schema from './schema/index.js';

/**
 * Client PostgreSQL condiviso (driver postgres.js) e istanza Drizzle.
 * Pool di connessioni dimensionato in modo conservativo: l'app gira dietro
 * un reverse proxy con un solo processo API.
 */
export const queryClient = postgres(config.DATABASE_URL, {
  max: 10,
  idle_timeout: 30,
  connect_timeout: 10,
  onnotice: () => {
    /* silenzia i NOTICE del server */
  },
});

export const db = drizzle(queryClient, { schema });

export type Database = typeof db;

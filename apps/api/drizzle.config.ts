import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  // drizzle-kit carica lo schema tramite il loader nativo di Node, che non
  // riscrive le estensioni ".js" -> ".ts". Per questo puntiamo allo schema
  // gia' compilato in dist (lo script db:generate esegue prima tsc).
  schema: './dist/db/schema/index.js',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
  strict: true,
  verbose: true,
});

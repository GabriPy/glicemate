import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { db, queryClient } from './index.js';

/**
 * Applica le migrazioni Drizzle. Viene invocato automaticamente all'avvio
 * dell'API (vedi src/index.ts) e puo' essere lanciato a mano con
 * `npm run db:migrate`.
 */
export async function runMigrations(): Promise<void> {
  const migrationsFolder = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../drizzle',
  );
  await migrate(db, { migrationsFolder });
}

// Esecuzione diretta da riga di comando.
const isDirectRun =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isDirectRun) {
  runMigrations()
    .then(async () => {
      // eslint-disable-next-line no-console
      console.log('Migrazioni applicate.');
      await queryClient.end();
      process.exit(0);
    })
    .catch(async (err) => {
      // eslint-disable-next-line no-console
      console.error('Errore durante le migrazioni:', err);
      await queryClient.end();
      process.exit(1);
    });
}

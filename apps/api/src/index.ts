import { buildApp } from './app.js';
import { config } from './config/index.js';
import { runMigrations } from './db/migrate.js';
import { queryClient } from './db/index.js';
import { startGlurooSyncScheduler } from './services/gluroo/sync.js';
import { startGlucoseAlertScheduler } from './modules/notifications/alerts.js';
import { startCleanupScheduler } from './services/cleanup/index.js';
import { APP_NAME } from './constants.js';

async function main(): Promise<void> {
  // Migrazioni automatiche all'avvio (retry se il DB non e' ancora pronto).
  await runMigrationsWithRetry();

  const app = await buildApp();

  // Job periodico di sincronizzazione delle glicemie dal provider.
  const stopScheduler = startGlurooSyncScheduler((message) =>
    app.log.warn(message),
  );

  // Job periodico di valutazione degli avvisi glicemici.
  const stopAlertScheduler = startGlucoseAlertScheduler((message) =>
    app.log.warn(message),
  );

  // Job periodico di pulizia (sessioni, token, account non verificati, audit).
  // Log a livello warn: in produzione il logger info è disattivato e i conteggi
  // di retention (soprattutto le cancellazioni) devono restare visibili.
  const stopCleanupScheduler = startCleanupScheduler((message) =>
    app.log.warn(message),
  );

  const shutdown = async (signal: string) => {
    app.log.info(`Ricevuto ${signal}, chiusura in corso...`);
    stopScheduler();
    stopAlertScheduler();
    stopCleanupScheduler();
    await app.close();
    await queryClient.end();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  await app.listen({ port: config.API_PORT, host: '0.0.0.0' });
  app.log.info(`${APP_NAME} API in ascolto sulla porta ${config.API_PORT}`);
}

async function runMigrationsWithRetry(attempts = 10): Promise<void> {
  for (let i = 1; i <= attempts; i += 1) {
    try {
      await runMigrations();
      return;
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(
        `Migrazione fallita (tentativo ${i}/${attempts}). Riprovo tra 3s...`,
      );
      if (i === attempts) throw err;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Avvio fallito:', err);
  process.exit(1);
});

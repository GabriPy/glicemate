import { spawn } from 'node:child_process';
import { createGunzip } from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { resolveKey, decryptFileToStream } from './lib/crypto.mjs';
import { pgUrl, maintenanceDatabase } from './lib/pg.mjs';

/**
 * Verifica periodica di ripristino su un database ISOLATO.
 *
 * Non basta che il backup esista: qui l'ultimo backup viene decifrato e
 * ripristinato su un database temporaneo separato (suffisso _restore_check),
 * si eseguono controlli di sanita' e poi il database temporaneo viene rimosso.
 * Non tocca mai i dati di produzione.
 */

const BACKUP_DIR = process.env.BACKUP_DIR ?? '/backups';
const INTERVAL_HOURS = Number(process.env.BACKUP_RESTORE_CHECK_INTERVAL_HOURS ?? 168);
const SUFFIX = '.sql.gz.enc';
const RESTORE_DB = `${process.env.POSTGRES_DB ?? 'glicemate'}_restore_check`;

function log(message) {
  console.log(`[restore-check] ${new Date().toISOString()} ${message}`);
}

function latestBackup() {
  if (!fs.existsSync(BACKUP_DIR)) return null;
  const files = fs
    .readdirSync(BACKUP_DIR)
    .filter((name) => name.endsWith(SUFFIX) && !name.endsWith('.tmp'))
    .map((name) => path.join(BACKUP_DIR, name))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return files[0] ?? null;
}

function psqlRun(database, args, input) {
  const child = spawn('psql', [pgUrl(database), '-v', 'ON_ERROR_STOP=1', ...args], {
    stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (c) => (stdout += c.toString()));
  child.stderr.on('data', (c) => (stderr += c.toString()));
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0
        ? resolve(stdout.trim())
        : reject(new Error(`psql (${database}) codice ${code}: ${stderr.trim().slice(0, 500)}`)),
    );
  });
  return { child, done };
}

async function createIsolatedDatabase() {
  await psqlRun(maintenanceDatabase(), ['-c', `DROP DATABASE IF EXISTS "${RESTORE_DB}"`]).done;
  await psqlRun(maintenanceDatabase(), ['-c', `CREATE DATABASE "${RESTORE_DB}"`]).done;
}

async function dropIsolatedDatabase() {
  try {
    await psqlRun(maintenanceDatabase(), ['-c', `DROP DATABASE IF EXISTS "${RESTORE_DB}"`]).done;
  } catch (err) {
    log(`attenzione: impossibile rimuovere ${RESTORE_DB}: ${err.message}`);
  }
}

async function restoreInto(pgDatabase, file, key) {
  const { child, done } = psqlRun(pgDatabase, ['-q', '-f', '-'], true);
  const gunzip = createGunzip();
  gunzip.pipe(child.stdin);
  const decrypted = decryptFileToStream(file, gunzip, key);
  await Promise.all([decrypted, done]);
}

async function runOnce(key) {
  const file = latestBackup();
  if (!file) {
    log('nessun backup disponibile: verifica rimandata');
    return;
  }
  log(`verifica su database isolato a partire da ${path.basename(file)}`);
  try {
    await createIsolatedDatabase();
    await restoreInto(RESTORE_DB, file, key);

    const tables = Number(
      await psqlRun(RESTORE_DB, [
        '-tAc',
        "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'",
      ]).done,
    );
    const users = Number(
      await psqlRun(RESTORE_DB, ['-tAc', 'SELECT count(*) FROM users']).done,
    );
    if (!tables || Number.isNaN(users)) {
      throw new Error('controlli di sanita\u0300 falliti: schema non ripristinato correttamente.');
    }
    // Solo metadati: nessun contenuto sanitario.
    log(`OK: ripristinato su database isolato (${tables} tabelle, ${users} utenti)`);
  } finally {
    await dropIsolatedDatabase();
  }
}

async function main() {
  const key = resolveKey();
  log(`avvio (intervallo ${INTERVAL_HOURS}h, database isolato ${RESTORE_DB})`);

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runOnce(key);
    } catch (err) {
      log(`ERRORE: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      running = false;
    }
  };

  await tick();
  if (process.argv.includes('--once')) return;
  // NB: il timer NON va "unref'd", altrimenti il processo terminerebbe subito
  // dopo la prima verifica e il container ripartirebbe in loop.
  setInterval(tick, INTERVAL_HOURS * 3600 * 1000);
}

main().catch((err) => {
  console.error(`[restore-check] avvio fallito: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});

import { spawn } from 'node:child_process';
import { createGzip } from 'node:zlib';
import { Writable } from 'node:stream';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { resolveKey, encryptStream, decryptFileToStream } from './lib/crypto.mjs';

/**
 * Backup periodico del database PostgreSQL.
 *
 * Flusso: pg_dump -> gzip -> AES-256-GCM (streaming) -> file .sql.gz.enc
 * Il file viene scritto su un percorso temporaneo e rinominato solo dopo essere
 * stato cifrato e verificato: un errore non lascia mai un backup parziale valido.
 *
 * La chiave arriva solo da BACKUP_ENCRYPTION_KEY / BACKUP_ENCRYPTION_PASSPHRASE:
 * in assenza di chiave il job termina senza scrivere nulla in chiaro.
 */

const APP_NAME = process.env.APP_NAME ?? 'glicemate';
const BACKUP_DIR = process.env.BACKUP_DIR ?? '/backups';
const INTERVAL_HOURS = Number(process.env.BACKUP_INTERVAL_HOURS ?? 24);
const RETENTION_DAYS = Number(process.env.BACKUP_RETENTION_DAYS ?? 30);
const VERIFY = (process.env.BACKUP_VERIFY ?? 'true') !== 'false';
const RUN_ONCE = process.argv.includes('--once');

const SUFFIX = '.sql.gz.enc';

function log(message) {
  // Solo metadati operativi: mai contenuti sanitari o segreti.
  console.log(`[backup] ${new Date().toISOString()} ${message}`);
}

function timestamp() {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\..+$/, 'Z');
}

function connectAndDump() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL non impostata.');
  const child = spawn(
    'pg_dump',
    ['--clean', '--if-exists', '--no-owner', databaseUrl],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`pg_dump uscito con codice ${code}: ${stderr.trim().slice(0, 500)}`)),
    );
  });
  return { stdout: child.stdout, done };
}

/** Verifica l'integrita': decifra e controlla l'header gzip, scartando l'output. */
async function verifyIntegrity(filePath, key) {
  const header = Buffer.alloc(2);
  let seen = 0;
  const sink = new Writable({
    write(chunk, _enc, cb) {
      if (seen === 0) chunk.copy(header, 0, 0, Math.min(2, chunk.length));
      seen += chunk.length;
      cb();
    },
  });
  await decryptFileToStream(filePath, sink, key);
  if (header[0] !== 0x1f || header[1] !== 0x8b) {
    throw new Error('Verifica fallita: il contenuto decifrato non e\' un gzip valido.');
  }
  return seen;
}

async function runBackupOnce(key) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const finalPath = path.join(BACKUP_DIR, `${APP_NAME}-${timestamp()}${SUFFIX}`);
  const tmpPath = `${finalPath}.tmp`;

  const out = fs.createWriteStream(tmpPath, { mode: 0o600 });
  try {
    const { stdout, done } = connectAndDump();
    const gz = stdout.pipe(createGzip());
    await encryptStream(gz, out, key);
    await done; // propaga un eventuale errore di pg_dump
    await new Promise((resolve, reject) => {
      out.on('finish', resolve);
      out.on('error', reject);
      out.end();
    });

    let plainBytes = 0;
    if (VERIFY) {
      plainBytes = await verifyIntegrity(tmpPath, key);
    }

    const checksum = crypto
      .createHash('sha256')
      .update(fs.readFileSync(tmpPath))
      .digest('hex');
    fs.renameSync(tmpPath, finalPath);
    fs.writeFileSync(`${finalPath}.sha256`, `${checksum}  ${path.basename(finalPath)}\n`);

    log(
      `completato ${path.basename(finalPath)} (cifrato, ${plainBytes || 'n/d'} byte in chiaro, sha256 ${checksum.slice(0, 12)}...)`,
    );
    return finalPath;
  } catch (err) {
    try {
      fs.rmSync(tmpPath, { force: true });
    } catch {
      /* ignora */
    }
    throw err;
  }
}

function applyRetention() {
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const name of fs.readdirSync(BACKUP_DIR)) {
    if (!name.endsWith(SUFFIX) && !name.endsWith(`${SUFFIX}.sha256`)) continue;
    const full = path.join(BACKUP_DIR, name);
    const stat = fs.statSync(full);
    if (stat.mtimeMs < cutoff) {
      fs.rmSync(full, { force: true });
      removed += 1;
    }
  }
  if (removed) log(`retention: rimossi ${removed} file oltre ${RETENTION_DAYS} giorni`);
}

async function main() {
  const key = resolveKey(); // lancia se manca la chiave: nessun backup in chiaro
  log(`avvio (intervallo ${INTERVAL_HOURS}h, retention ${RETENTION_DAYS}g, verifica ${VERIFY})`);

  let running = false;
  const tick = async () => {
    if (running) {
      log('tick ignorato: esecuzione precedente ancora in corso');
      return;
    }
    running = true;
    try {
      await runBackupOnce(key);
      applyRetention();
    } catch (err) {
      log(`ERRORE: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      running = false;
    }
  };

  await tick();
  if (RUN_ONCE) return;

  // NB: il timer NON va "unref'd", altrimenti il processo terminerebbe subito
  // dopo il primo backup e il container ripartirebbe in loop.
  setInterval(tick, INTERVAL_HOURS * 3600 * 1000);
}

main().catch((err) => {
  console.error(`[backup] avvio fallito: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});

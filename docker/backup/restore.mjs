import { spawn } from 'node:child_process';
import { createGunzip } from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { resolveKey, decryptFileToStream } from './lib/crypto.mjs';
import { pgUrl, defaultDatabase } from './lib/pg.mjs';

/**
 * Ripristino manuale di un backup cifrato.
 *
 * Uso:
 *   node restore.mjs <file.sql.gz.enc> [database] [--yes]
 *
 * Senza --yes mostra solo cosa farebbe (dry-run). Il dump usa --clean --if-exists,
 * percio' il ripristino sovrascrive gli oggetti esistenti nel database di
 * destinazione. Per ripristinare su un database isolato, creare prima il DB
 * (vuoto) e passarne il nome come secondo argomento.
 */

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('-') && a.endsWith('.enc'));
const dbArg = args.find((a, i) => i > args.indexOf(file) && !a.startsWith('-'));
const confirmed = args.includes('--yes');
const target = dbArg ?? defaultDatabase();

async function main() {
  if (!file || !fs.existsSync(file)) {
    console.error('Uso: node restore.mjs <file.sql.gz.enc> [database] [--yes]');
    process.exit(1);
  }
  if (!confirmed) {
    console.log(
      `[restore] dry-run: decifrerei ${path.basename(file)} e lo ripristinerei su "${target}".\n` +
        'Aggiungi --yes per procedere. Assicurati di aver testato prima su un database isolato.',
    );
    return;
  }

  const key = resolveKey();
  console.log(`[restore] ripristino di ${path.basename(file)} su "${target}"`);
  const child = spawn('psql', [pgUrl(target), '-v', 'ON_ERROR_STOP=1', '-q', '-f', '-'], {
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  let stderr = '';
  child.stderr.on('data', (c) => (stderr += c.toString()));
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`psql codice ${code}: ${stderr.trim()}`)),
    );
  });

  const gunzip = createGunzip();
  gunzip.pipe(child.stdin);
  await Promise.all([decryptFileToStream(file, gunzip, key), done]);
  console.log('[restore] completato.');
}

main().catch((err) => {
  console.error(`[restore] errore: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});

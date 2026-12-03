import crypto from 'node:crypto';
import { config } from '../config/index.js';

/**
 * Cifratura applicativa dei campi sanitari liberi (note/descrizioni).
 *
 * Formato busta (stringa):  gmenc:v<versione>:<base64([IV][authTag][ciphertext])>
 *
 * - La chiave NON sta nel database: arriva da variabile d'ambiente / secret.
 * - La versione nel prefisso abilita la rotazione: le righe piu' vecchie restano
 *   decifrabili finche' la chiave precedente e' fornita.
 * - I valori NON cifrati (senza prefisso) sono trattati come testo in chiaro
 *   (retrocompatibilita' con le righe esistenti), cosi' l'attivazione non rompe
 *   i dati gia' presenti.
 *
 * Sono cifrati solo i campi testuali non usati in filtri/ordinamenti/aggregazioni.
 * I valori clinici numerici (glicemia, insulina, carboidrati) restano in chiaro
 * perche' servono a query per intervallo e statistiche (AGP): vedi ARCHITECTURE.md.
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const PREFIX = 'gmenc';

export type Keyring = Map<number, Buffer>;

export function parseKey(raw: string): Buffer {
  const isHex = /^[0-9a-fA-F]{64}$/.test(raw);
  const key = isHex ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
  if (key.length !== 32) {
    throw new Error('Chiave di cifratura dei campi non valida: servono 32 byte.');
  }
  return key;
}

/** Costruisce il portachiavi (versione corrente + eventuale precedente). */
export function buildKeyring(): Keyring {
  const current = config.DATA_ENCRYPTION_KEY ?? config.ENCRYPTION_KEY;
  const currentVersion = config.DATA_ENCRYPTION_KEY_VERSION;
  const map: Keyring = new Map();
  map.set(currentVersion, parseKey(current));
  if (config.DATA_ENCRYPTION_KEY_PREVIOUS) {
    map.set(currentVersion - 1, parseKey(config.DATA_ENCRYPTION_KEY_PREVIOUS));
  }
  return map;
}

export function encryptFieldWith(
  keyring: Keyring,
  version: number,
  plaintext: string,
): string {
  const key = keyring.get(version);
  if (!key) throw new Error(`Chiave di versione ${version} non disponibile.`);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const payload = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
  return `${PREFIX}:v${version}:${payload.toString('base64')}`;
}

export function decryptFieldWith(keyring: Keyring, value: string): string {
  if (!value.startsWith(`${PREFIX}:`)) return value; // riga legacy in chiaro
  const parts = value.split(':');
  const version = Number((parts[1] ?? '').replace(/^v/, ''));
  const key = keyring.get(version);
  if (!key) {
    throw new Error(`Chiave di versione ${version} non disponibile per la decifratura.`);
  }
  const payload = Buffer.from(parts[2] ?? '', 'base64');
  const iv = payload.subarray(0, IV_LENGTH);
  const tag = payload.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const ciphertext = payload.subarray(IV_LENGTH + TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

/** True se il valore e' una busta cifrata gestita da questo modulo. */
export function isEncryptedField(value: string | null): boolean {
  return typeof value === 'string' && value.startsWith(`${PREFIX}:`);
}

let cachedKeyring: Keyring | null = null;
function keyring(): Keyring {
  if (!cachedKeyring) cachedKeyring = buildKeyring();
  return cachedKeyring;
}

/** Cifra un campo testuale (null passa attraverso). */
export function encryptField(value: string | null): string | null {
  if (value === null) return null;
  return encryptFieldWith(keyring(), config.DATA_ENCRYPTION_KEY_VERSION, value);
}

/** Decifra un campo testuale; i valori legacy in chiaro tornano invariati. */
export function decryptField(value: string | null): string | null {
  if (value === null) return null;
  return decryptFieldWith(keyring(), value);
}

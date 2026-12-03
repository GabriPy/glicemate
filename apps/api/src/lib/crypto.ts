import crypto from 'node:crypto';
import { config } from '../config/index.js';

/**
 * Cifratura simmetrica a riposo (AES-256-GCM).
 *
 * Usata per dati sensibili come le credenziali Gluroo: la chiave NON sta mai
 * nel database, ma in una variabile d'ambiente / secret (ENCRYPTION_KEY).
 *
 * Formato del payload cifrato (poi codificato in base64):
 *   [1 byte versione][12 byte IV][16 byte authTag][N byte ciphertext]
 * Il prefisso di versione permette di ruotare l'algoritmo in futuro.
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96 bit, raccomandato per GCM
const TAG_LENGTH = 16;
const VERSION = 0x01;

function getKey(): Buffer {
  const isHex = /^[0-9a-fA-F]{64}$/.test(config.ENCRYPTION_KEY);
  const key = isHex
    ? Buffer.from(config.ENCRYPTION_KEY, 'hex')
    : Buffer.from(config.ENCRYPTION_KEY, 'base64');

  if (key.length !== 32) {
    throw new Error('ENCRYPTION_KEY deve essere di 32 byte.');
  }
  return key;
}

export function encryptString(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const payload = Buffer.concat([Buffer.from([VERSION]), iv, tag, ciphertext]);
  return payload.toString('base64');
}

export function decryptString(encoded: string): string {
  const key = getKey();
  const payload = Buffer.from(encoded, 'base64');

  const version = payload[0];
  if (version !== VERSION) {
    throw new Error(`Versione di cifratura non supportata: ${version}`);
  }

  const iv = payload.subarray(1, 1 + IV_LENGTH);
  const tag = payload.subarray(1 + IV_LENGTH, 1 + IV_LENGTH + TAG_LENGTH);
  const ciphertext = payload.subarray(1 + IV_LENGTH + TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString(
    'utf8',
  );
}

/** Genera un token casuale URL-safe (per verifica email, reset, inviti). */
export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

/** Hash generico (per confronto sicuro di token monouso, se serve). */
export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

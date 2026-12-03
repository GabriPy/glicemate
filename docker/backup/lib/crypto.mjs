import crypto from 'node:crypto';
import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';

/**
 * Cifratura autenticata dei backup (AES-256-GCM).
 *
 * Formato del payload: [1 byte versione][12 byte IV][N ciphertext][16 byte authTag]
 * L'authTag e' in coda, cosi' la cifratura/decifratura puo' avvenire in streaming
 * senza bufferizzare l'intero dump in memoria.
 *
 * La chiave NON viene mai salvata insieme ai backup: arriva solo da variabile
 * d'ambiente / secret. Modulo volutamente privo di dipendenze, cosi' gira sia nel
 * container di backup sia nei test.
 */

const ALGORITHM = 'aes-256-gcm';
export const IV_LENGTH = 12;
export const TAG_LENGTH = 16;
export const VERSION = 0x01;

const DEFAULT_SALT = 'glicemate-backup-key-derivation';

/**
 * Risolve la chiave di 32 byte da:
 *  - BACKUP_ENCRYPTION_KEY: 32 byte in base64 (preferito), oppure
 *  - BACKUP_ENCRYPTION_PASSPHRASE: derivata con scrypt (salt configurabile).
 * Lancia se non e' disponibile alcuna chiave: non si scrivono mai backup in chiaro.
 */
export function resolveKey(env = process.env) {
  const encoded = env.BACKUP_ENCRYPTION_KEY;
  if (encoded) {
    const key = Buffer.from(encoded, 'base64');
    if (key.length !== 32) {
      throw new Error('BACKUP_ENCRYPTION_KEY non valida: servono 32 byte in base64.');
    }
    return key;
  }

  const passphrase = env.BACKUP_ENCRYPTION_PASSPHRASE;
  if (passphrase) {
    const salt = Buffer.from(env.BACKUP_ENCRYPTION_SALT ?? DEFAULT_SALT, 'utf8');
    return crypto.scryptSync(passphrase, salt, 32);
  }

  throw new Error(
    'Chiave di backup assente: imposta BACKUP_ENCRYPTION_KEY (32 byte base64) oppure BACKUP_ENCRYPTION_PASSPHRASE.',
  );
}

/** Cifra un buffer in memoria. Usato dai test e da payload piccoli. */
export function encryptBuffer(plaintext, key) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, ciphertext, cipher.getAuthTag()]);
}

/** Decifra un buffer prodotto da encryptBuffer. */
export function decryptBuffer(payload, key) {
  const version = payload[0];
  if (version !== VERSION) {
    throw new Error(`Versione di backup non supportata: ${version}`);
  }
  const iv = payload.subarray(1, 1 + IV_LENGTH);
  const tag = payload.subarray(payload.length - TAG_LENGTH);
  const ciphertext = payload.subarray(1 + IV_LENGTH, payload.length - TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/**
 * Cifra uno stream leggibile verso uno stream scrivibile, in streaming.
 * Scrive header + ciphertext progressivamente e l'authTag in coda.
 */
export async function encryptStream(input, output, key) {
  if (key.length !== 32) throw new Error('La chiave di backup deve essere di 32 byte.');
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  output.write(Buffer.from([VERSION]));
  output.write(iv);
  for await (const chunk of input) {
    const enc = cipher.update(chunk);
    if (enc.length && !output.write(enc)) {
      await new Promise((resolve) => output.once('drain', resolve));
    }
  }
  const tail = cipher.final();
  if (tail.length) output.write(tail);
  output.write(cipher.getAuthTag());
}

/**
 * Decifra un file di backup verso uno stream scrivibile, verificando l'authTag.
 * Legge header e tag in modo posizionale, poi fa streaming del solo ciphertext.
 */
export async function decryptFileToStream(filePath, output, key) {
  const size = fs.statSync(filePath).size;
  const headerLength = 1 + IV_LENGTH;
  if (size <= headerLength + TAG_LENGTH) {
    throw new Error('File di backup troppo corto o corrotto.');
  }

  const header = Buffer.alloc(headerLength);
  const tag = Buffer.alloc(TAG_LENGTH);
  const fd = fs.openSync(filePath, 'r');
  try {
    fs.readSync(fd, header, 0, header.length, 0);
    fs.readSync(fd, tag, 0, tag.length, size - TAG_LENGTH);
  } finally {
    fs.closeSync(fd);
  }

  const version = header[0];
  if (version !== VERSION) {
    throw new Error(`Versione di backup non supportata: ${version}`);
  }
  const iv = header.subarray(1, headerLength);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const ciphertext = fs.createReadStream(filePath, {
    start: headerLength,
    end: size - TAG_LENGTH - 1,
  });
  await pipeline(ciphertext, decipher, output);
}

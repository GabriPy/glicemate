import { describe, it, expect, afterAll } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import {
  decryptBuffer,
  decryptFileToStream,
  encryptBuffer,
  encryptStream,
  resolveKey,
} from '../../../docker/backup/lib/crypto.mjs';

const KEY_B64 = crypto.randomBytes(32).toString('base64');
const KEY = Buffer.from(KEY_B64, 'base64');

describe('backup: risoluzione della chiave', () => {
  it('accetta una chiave base64 di 32 byte', () => {
    expect(resolveKey({ BACKUP_ENCRYPTION_KEY: KEY_B64 })).toEqual(KEY);
  });

  it('deriva una chiave da una passphrase (deterministica)', () => {
    const a = resolveKey({ BACKUP_ENCRYPTION_PASSPHRASE: 'segreta', BACKUP_ENCRYPTION_SALT: 's' });
    const b = resolveKey({ BACKUP_ENCRYPTION_PASSPHRASE: 'segreta', BACKUP_ENCRYPTION_SALT: 's' });
    expect(a.length).toBe(32);
    expect(a).toEqual(b);
  });

  it('rifiuta una chiave base64 di lunghezza errata', () => {
    expect(() => resolveKey({ BACKUP_ENCRYPTION_KEY: 'AAAA' })).toThrow();
  });

  it('rifiuta di procedere senza alcuna chiave (nessun backup in chiaro)', () => {
    expect(() => resolveKey({})).toThrow();
  });
});

describe('backup: cifratura autenticata AES-256-GCM', () => {
  it('cifra e decifra correttamente un payload binario', () => {
    const plaintext = Buffer.from('contenuto del dump postgres \x00\x01\x02', 'utf8');
    const enc = encryptBuffer(plaintext, KEY);
    expect(enc.equals(plaintext)).toBe(false);
    expect(decryptBuffer(enc, KEY).equals(plaintext)).toBe(true);
  });

  it('produce ciphertext diversi per lo stesso input (IV casuale)', () => {
    const p = Buffer.from('dump');
    expect(encryptBuffer(p, KEY).equals(encryptBuffer(p, KEY))).toBe(false);
  });

  it('rileva la manomissione del payload (integrita autenticata)', () => {
    const enc = encryptBuffer(Buffer.from('dump-importante'), KEY);
    enc[enc.length - 1] ^= 0xff;
    expect(() => decryptBuffer(enc, KEY)).toThrow();
  });

  it('rifiuta di decifrare con una chiave diversa', () => {
    const enc = encryptBuffer(Buffer.from('dump'), KEY);
    const other = crypto.randomBytes(32);
    expect(() => decryptBuffer(enc, other)).toThrow();
  });

  it('rifiuta una versione di formato sconosciuta', () => {
    const enc = encryptBuffer(Buffer.from('dump'), KEY);
    enc[0] = 0x02;
    expect(() => decryptBuffer(enc, KEY)).toThrow();
  });
});

describe('backup: cifratura in streaming', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'glicemate-backup-'));
  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  async function writeEncrypted(name: string, data: Buffer): Promise<string> {
    const file = path.join(tmpDir, name);
    const out = fs.createWriteStream(file);
    await encryptStream(Readable.from(data), out, KEY);
    await new Promise((resolve) => out.end(resolve));
    return file;
  }

  it('cifra e decifra in streaming un payload binario', async () => {
    const data = Buffer.from('dump postgres \x00\x01\x02 in streaming', 'utf8');
    const file = await writeEncrypted('round-trip.enc', data);

    const chunks: Buffer[] = [];
    const sink = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(chunk);
        cb();
      },
    });
    await decryptFileToStream(file, sink, KEY);
    expect(Buffer.concat(chunks).equals(data)).toBe(true);
  });

  it('rileva manomissione del file cifrato', async () => {
    const file = await writeEncrypted('tampered.enc', Buffer.from('contenuto lungo '.repeat(100)));
    const raw = fs.readFileSync(file);
    raw[raw.length - 1] ^= 0xff; // corrompe l'authTag in coda
    fs.writeFileSync(file, raw);

    const sink = new Writable({ write(_c, _e, cb) { cb(); } });
    await expect(decryptFileToStream(file, sink, KEY)).rejects.toThrow();
  });

  it('rifiuta un file troppo corto senza scrivere output', async () => {
    const file = path.join(tmpDir, 'short.enc');
    fs.writeFileSync(file, Buffer.from([0x01, 0x02, 0x03]));
    const sink = new Writable({ write(_c, _e, cb) { cb(); } });
    await expect(decryptFileToStream(file, sink, KEY)).rejects.toThrow();
  });
});

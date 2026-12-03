import { describe, it, expect } from 'vitest';
import { decryptString, encryptString, sha256, generateToken } from '../src/lib/crypto.js';

describe('cifratura credenziali (AES-256-GCM)', () => {
  it('cifra e decifra correttamente una stringa', () => {
    const plaintext = 'gluroo-secret-token-1234567890';
    const encrypted = encryptString(plaintext);
    expect(encrypted).not.toContain(plaintext);
    expect(decryptString(encrypted)).toBe(plaintext);
  });

  it('produce ciphertext diversi per lo stesso input (IV casuale)', () => {
    const a = encryptString('stesso-valore');
    const b = encryptString('stesso-valore');
    expect(a).not.toBe(b);
    expect(decryptString(a)).toBe('stesso-valore');
    expect(decryptString(b)).toBe('stesso-valore');
  });

  it('fallisce se il payload viene manomesso', () => {
    const encrypted = encryptString('dato-sensibile');
    const buf = Buffer.from(encrypted, 'base64');
    buf[buf.length - 1] = (buf[buf.length - 1]! ^ 0xff) & 0xff;
    expect(() => decryptString(buf.toString('base64'))).toThrow();
  });

  it('sha256 e generateToken sono deterministici/casuali come atteso', () => {
    expect(sha256('abc')).toBe(sha256('abc'));
    expect(sha256('abc')).not.toBe(sha256('abd'));
    expect(generateToken(16)).not.toBe(generateToken(16));
  });
});

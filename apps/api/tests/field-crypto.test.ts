import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import {
  type Keyring,
  parseKey,
  encryptFieldWith,
  decryptFieldWith,
  isEncryptedField,
  encryptField,
  decryptField,
} from '../src/lib/field-crypto.js';

const KEY_V1 = Buffer.alloc(32, 1).toString('base64');
const KEY_V2 = Buffer.alloc(32, 2).toString('base64');

function keyringOf(entries: Record<number, string>): Keyring {
  return new Map(Object.entries(entries).map(([v, k]) => [Number(v), parseKey(k)]));
}

describe('field-crypto / parseKey', () => {
  it('accetta una chiave di 32 byte in base64', () => {
    expect(parseKey(KEY_V1)).toHaveLength(32);
  });

  it('accetta una chiave di 32 byte in esadecimale', () => {
    expect(parseKey(crypto.randomBytes(32).toString('hex'))).toHaveLength(32);
  });

  it('rifiuta una chiave di lunghezza errata', () => {
    expect(() => parseKey('troppo-corta')).toThrow();
  });
});

describe('field-crypto / round-trip e busta', () => {
  it('cifra e decifra un testo con la stessa chiave', () => {
    const kr = keyringOf({ 1: KEY_V1 });
    const enc = encryptFieldWith(kr, 1, 'nota sanitaria personale');
    expect(enc).toMatch(/^gmenc:v1:/);
    expect(enc).not.toContain('nota sanitaria');
    expect(decryptFieldWith(kr, enc)).toBe('nota sanitaria personale');
  });

  it('produce ciphertext diverso a ogni chiamata (IV casuale)', () => {
    const kr = keyringOf({ 1: KEY_V1 });
    const a = encryptFieldWith(kr, 1, 'stesso testo');
    const b = encryptFieldWith(kr, 1, 'stesso testo');
    expect(a).not.toBe(b);
  });

  it('tratta i valori legacy in chiaro come passthrough', () => {
    const kr = keyringOf({ 1: KEY_V1 });
    const plaintext = 'valore scritto prima della cifratura';
    expect(decryptFieldWith(kr, plaintext)).toBe(plaintext);
    expect(isEncryptedField(plaintext)).toBe(false);
  });

  it('riconosce una busta cifrata', () => {
    const kr = keyringOf({ 1: KEY_V1 });
    expect(isEncryptedField(encryptFieldWith(kr, 1, 'x'))).toBe(true);
    expect(isEncryptedField(null)).toBe(false);
  });
});

describe('field-crypto / rotazione delle chiavi', () => {
  it('decifra un valore della versione precedente durante la rotazione', () => {
    const old = keyringOf({ 1: KEY_V1 });
    const enc = encryptFieldWith(old, 1, 'dato storico');

    // Dopo la rotazione la versione 2 e' quella corrente, la 1 resta disponibile.
    const rotated = keyringOf({ 1: KEY_V1, 2: KEY_V2 });
    expect(decryptFieldWith(rotated, enc)).toBe('dato storico');

    // I nuovi dati usano la versione corrente.
    const fresh = encryptFieldWith(rotated, 2, 'dato nuovo');
    expect(fresh).toMatch(/^gmenc:v2:/);
    expect(decryptFieldWith(rotated, fresh)).toBe('dato nuovo');
  });

  it('fallisce se la chiave della versione richiesta non e disponibile', () => {
    const enc = encryptFieldWith(keyringOf({ 1: KEY_V1 }), 1, 'segreto');
    const onlyV2 = keyringOf({ 2: KEY_V2 });
    expect(() => decryptFieldWith(onlyV2, enc)).toThrow();
  });
});

describe('field-crypto / integrita (GCM)', () => {
  it('rifiuta un ciphertext manomesso', () => {
    const kr = keyringOf({ 1: KEY_V1 });
    const enc = encryptFieldWith(kr, 1, 'testo integro');
    const parts = enc.split(':');
    const payload = Buffer.from(parts[2]!, 'base64');
    const last = payload.length - 1;
    payload[last] = payload[last]! ^ 0xff;
    const tampered = `${parts[0]}:${parts[1]}:${payload.toString('base64')}`;
    expect(() => decryptFieldWith(kr, tampered)).toThrow();
  });

  it('rifiuta la decifratura con una chiave diversa', () => {
    const enc = encryptFieldWith(keyringOf({ 1: KEY_V1 }), 1, 'testo');
    expect(() => decryptFieldWith(keyringOf({ 1: KEY_V2 }), enc)).toThrow();
  });
});

describe('field-crypto / helper ad alto livello (config di test)', () => {
  it('cifra e decifra con la chiave da configurazione', () => {
    const value = 'nota di esempio';
    const enc = encryptField(value);
    expect(enc).not.toBeNull();
    expect(isEncryptedField(enc)).toBe(true);
    expect(decryptField(enc)).toBe(value);
  });

  it('null passa attraverso invariato', () => {
    expect(encryptField(null)).toBeNull();
    expect(decryptField(null)).toBeNull();
  });
});

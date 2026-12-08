import { describe, expect, it } from 'vitest';
import {
  assertSafeProviderUrlShape,
  isPrivateIp,
} from '../src/lib/ssrf.js';

describe('SSRF: classificazione IP', () => {
  it.each([
    '127.0.0.1',
    '10.0.0.1',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.10',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    '::',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    '::ffff:127.0.0.1',
  ])('blocca %s', (ip) => {
    expect(isPrivateIp(ip)).toBe(true);
  });

  it.each(['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111'])(
    'consente %s',
    (ip) => {
      expect(isPrivateIp(ip)).toBe(false);
    },
  );
});

describe('SSRF: URL del provider', () => {
  it('richiede HTTPS', () => {
    expect(() => assertSafeProviderUrlShape('http://example.com')).toThrow();
  });

  it('rifiuta localhost e IP privati', () => {
    expect(() => assertSafeProviderUrlShape('https://localhost')).toThrow();
    expect(() => assertSafeProviderUrlShape('https://127.0.0.1')).toThrow();
    expect(() => assertSafeProviderUrlShape('https://169.254.169.254')).toThrow();
    expect(() => assertSafeProviderUrlShape('https://[::1]')).toThrow();
    expect(() => assertSafeProviderUrlShape('https://[::ffff:127.0.0.1]')).toThrow();
  });

  it('rifiuta credenziali nell’URL', () => {
    expect(() => assertSafeProviderUrlShape('https://user:pass@example.com')).toThrow();
  });

  it('accetta un host HTTPS pubblico', () => {
    expect(assertSafeProviderUrlShape('https://example.ns.gluroo.com').hostname).toBe(
      'example.ns.gluroo.com',
    );
  });
});

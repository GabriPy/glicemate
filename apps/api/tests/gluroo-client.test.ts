import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchEntries } from '../src/services/gluroo/client.js';

describe('autenticazione Gluroo', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('invia il token Bearer e il valore api-secret quando configurati', async () => {
    let requestHeaders: Headers | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        requestHeaders = new Headers(init?.headers);
        return new Response(JSON.stringify({ entries: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }),
    );

    await fetchEntries('https://gluroo.example', {
      token: 'token-value',
      apiSecretHeader: 'secret-header-value',
    });

    expect(requestHeaders?.get('authorization')).toBe('Bearer token-value');
    expect(requestHeaders?.get('api-secret')).toBe('secret-header-value');
  });
});

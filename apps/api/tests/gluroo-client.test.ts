import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchEntries } from '../src/services/gluroo/client.js';

describe('autenticazione Gluroo', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('usa il digest api-secret senza inviare il token in query', async () => {
    let requestUrl: URL | null = null;
    let requestHeaders: Headers | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        requestUrl = new URL(String(input));
        requestHeaders = new Headers(init?.headers);
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }),
    );

    await fetchEntries('https://gluroo.example', {
      token: 'token-value',
      apiSecretHeader: 'secret-header-value',
    }, 3);

    expect(requestUrl?.pathname).toBe('/api/v1/entries.json');
    expect(requestUrl?.searchParams.get('count')).toBe('3');
    expect(requestUrl?.searchParams.has('token')).toBe(false);
    expect(requestHeaders?.has('authorization')).toBe(false);
    expect(requestHeaders?.get('api-secret')).toBe('secret-header-value');
  });

  it('invia il segreto API come parametro token se manca api-secret', async () => {
    let requestUrl: URL | null = null;
    let requestHeaders: Headers | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        requestUrl = new URL(String(input));
        requestHeaders = new Headers(init?.headers);
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }),
    );

    await fetchEntries('https://gluroo.example', { token: 'plain-secret' }, 3);

    expect(requestUrl?.pathname).toBe('/api/v1/entries.json');
    expect(requestUrl?.searchParams.get('count')).toBe('3');
    expect(requestUrl?.searchParams.get('token')).toBe('plain-secret');
    expect(requestHeaders?.has('authorization')).toBe(false);
  });
});

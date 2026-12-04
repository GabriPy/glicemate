import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchEntries } from '../src/services/gluroo/client.js';

describe('autenticazione Gluroo', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('invia entrambi gli header Gluroo e legge il payload sgv', async () => {
    let requestUrl: URL | null = null;
    let requestHeaders: Headers | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        requestUrl = new URL(String(input));
        requestHeaders = new Headers(init?.headers);
        return new Response(JSON.stringify([
          {
            sgv: 143,
            date: 1_767_000_000_000,
            dateString: '2026-01-03T04:05:00.000Z',
            trend: 3,
          },
        ]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }),
    );

    const [entry] = await fetchEntries('https://gluroo.example', {
      token: 'token-value',
      apiSecretHeader: 'secret-header-value',
    }, 3);

    expect(requestUrl?.pathname).toBe('/api/v1/entries/sgv.json');
    expect(requestUrl?.searchParams.get('count')).toBe('3');
    expect(requestUrl?.searchParams.has('token')).toBe(false);
    expect(requestHeaders?.get('authorization')).toBe('Bearer token-value');
    expect(requestHeaders?.get('api-secret')).toBe('secret-header-value');
    expect(entry.valueMgdl).toBe(143);
    expect(entry.measuredAt.toISOString()).toBe('2026-01-03T04:05:00.000Z');
    expect(entry.trend).toBe('RISING_SLOW');
  });
});

#!/usr/bin/env node
/**
 * Smoke test post-deploy.
 *
 * Uso:
 *   node scripts/smoke.mjs https://glicemate.it
 *   SMOKE_BASE_URL=https://glicemate.it node scripts/smoke.mjs
 *
 * Verifica:
 *  - health e database;
 *  - endpoint /api/version (deploy aggiornato);
 *  - anteprima invito caregiver presente (non 404);
 *  - /api/auth/me risponde senza errore.
 */
const baseUrl = (process.argv[2] ?? process.env.SMOKE_BASE_URL ?? 'http://localhost:3000')
  .replace(/\/+$/, '');

const checks = [];

async function check(name, path, validate) {
  const url = `${baseUrl}${path}`;
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
    const text = await response.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    const result = validate({ status: response.status, body, headers: response.headers });
    checks.push({ name, url, ok: result.ok, detail: result.detail });
  } catch (error) {
    checks.push({
      name,
      url,
      ok: false,
      detail: error instanceof Error ? error.message : String(error),
    });
  }
}

await check('health', '/health', ({ status, body }) => ({
  ok: status === 200 && body?.status === 'ok' && body?.db === true,
  detail: `status=${status} app=${body?.app ?? '?'} db=${body?.db ?? '?'}`,
}));

await check('version', '/api/version', ({ status, body }) => ({
  ok: status === 200 && Boolean(body?.version),
  detail: `status=${status} version=${body?.version ?? '?'} commit=${body?.commit ?? '?'}`,
}));

await check('caregiver invite endpoint', '/api/sharing/invite?token=smoke-test-token', ({ status, body }) => ({
  // Un token inesistente deve arrivare alla route e rispondere TOKEN_INVALID,
  // non 404: un 404 significa API vecchia o route non montata.
  ok: status === 400 && body?.error?.code === 'TOKEN_INVALID',
  detail: `status=${status} code=${body?.error?.code ?? '?'}`,
}));

await check('auth/me', '/api/auth/me', ({ status, body }) => ({
  ok: status === 200 && Object.prototype.hasOwnProperty.call(body ?? {}, 'user'),
  detail: `status=${status} user=${body?.user === null ? 'guest' : 'session'}`,
}));

for (const result of checks) {
  console.log(`${result.ok ? 'OK  ' : 'FAIL'} ${result.name} — ${result.detail}`);
}

if (checks.some((result) => !result.ok)) {
  console.error(`\nSmoke test fallito su ${baseUrl}`);
  process.exit(1);
}

console.log(`\nSmoke test completato su ${baseUrl}`);

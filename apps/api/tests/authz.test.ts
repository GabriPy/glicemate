import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import { describe, expect, it } from 'vitest';
import { registerAuth } from '../src/plugins/auth.js';

async function buildTestApp(role: 'owner' | 'caregiver') {
  const app = Fastify();
  await app.register(cookie);
  await registerAuth(app);
  app.addHook('onRequest', async (request) => {
    request.currentUser = {
      id: 'test-user',
      email: 'test@example.test',
      pendingEmail: null,
      username: 'test',
      displayName: 'Test',
      role,
      locale: 'it',
      timezone: 'Europe/Rome',
      emailVerifiedAt: new Date(),
      totpEnabled: false,
    };
  });
  app.get('/owner-only', { preHandler: app.requireOwner }, async () => ({ ok: true }));
  return app;
}

describe('requireOwner', () => {
  it('blocca un account caregiver anche sulle API dirette', async () => {
    const app = await buildTestApp('caregiver');
    const response = await app.inject({ method: 'GET', url: '/owner-only' });
    expect(response.statusCode).toBe(403);
    await app.close();
  });

  it('consente un account owner verificato', async () => {
    const app = await buildTestApp('owner');
    const response = await app.inject({ method: 'GET', url: '/owner-only' });
    expect(response.statusCode).toBe(200);
    await app.close();
  });
});

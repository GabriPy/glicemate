import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { adminRoutes } from '../src/modules/admin/routes.js';

describe('admin API: protezione token', () => {
  it('nasconde la route se il token manca', async () => {
    const app = Fastify();
    await app.register(adminRoutes);
    const response = await app.inject({ method: 'GET', url: '/admin/users' });
    expect(response.statusCode).toBe(404);
    await app.close();
  });

  it('nasconde la route con un token errato', async () => {
    const app = Fastify();
    await app.register(adminRoutes);
    const response = await app.inject({
      method: 'GET',
      url: '/admin/users',
      headers: { 'x-admin-token': 'wrong-token' },
    });
    expect(response.statusCode).toBe(404);
    await app.close();
  });
});

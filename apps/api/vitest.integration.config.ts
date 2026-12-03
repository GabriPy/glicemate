import { defineConfig } from 'vitest/config';

/**
 * Config per i test di integrazione: richiedono un PostgreSQL raggiungibile.
 * Avvio consigliato:
 *   docker run --rm -d -p 55432:5432 -e POSTGRES_USER=glicemate \
 *     -e POSTGRES_PASSWORD=glicemate -e POSTGRES_DB=glicemate_test postgres:16-alpine
 *   npm run test:integration --workspace @glicemate/api
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      APP_NAME: 'Glicemate',
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        'postgres://glicemate:glicemate@localhost:55432/glicemate_test',
      ENCRYPTION_KEY: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
      SESSION_SECRET: 'test-session-secret-0123456789',
      EMAIL_PROVIDER: 'console',
    },
  },
});

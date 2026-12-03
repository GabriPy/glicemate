import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // I test di integrazione richiedono un PostgreSQL (vedi vitest.integration.config.ts).
    exclude: ['**/node_modules/**', '**/dist/**', 'tests/integration/**'],
    env: {
      NODE_ENV: 'test',
      APP_NAME: 'Glicemate',
      DATABASE_URL: 'postgres://test:test@localhost:5432/glicemate_test',
      // 32 byte in base64 (chiave fittizia valida solo per i test).
      ENCRYPTION_KEY: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
      SESSION_SECRET: 'test-session-secret-0123456789',
      EMAIL_PROVIDER: 'console',
    },
  },
});

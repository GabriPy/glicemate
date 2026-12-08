/** Informazioni di build esposte da /api/version e dalla UI. */
import { readFileSync } from 'node:fs';
import { APP_NAME } from '../constants.js';

function packageVersion(): string {
  try {
    const pkg = JSON.parse(
      readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
    ) as { version?: string };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

export const APP_VERSION = process.env.APP_VERSION ?? packageVersion();
export const GIT_COMMIT = process.env.GIT_COMMIT ?? 'dev';
export const BUILD_TIME = process.env.BUILD_TIME ?? null;
export const NODE_ENV = process.env.NODE_ENV ?? 'development';

export function buildInfo() {
  return {
    app: APP_NAME,
    version: APP_VERSION,
    commit: GIT_COMMIT,
    builtAt: BUILD_TIME,
    environment: NODE_ENV,
  };
}

/** Informazioni minime esposte pubblicamente: niente commit/build. */
export function publicVersionInfo() {
  return {
    app: APP_NAME,
    version: APP_VERSION,
  };
}

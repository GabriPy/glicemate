/** Informazioni di build esposte da /api/version e dalla UI. */
import { APP_NAME } from '../constants.js';

export const APP_VERSION = process.env.APP_VERSION ?? '0.1.0';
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

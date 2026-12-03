import { config } from '../config/index.js';

/** Slug tecnico derivato da APP_NAME (per cookie, container, ecc.). */
export const appSlug = config.APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Nomi dei cookie, derivati dal brand per coerenza. */
export const COOKIE_NAMES = {
  session: `${appSlug}_session`,
  csrf: `${appSlug}_csrf`,
} as const;

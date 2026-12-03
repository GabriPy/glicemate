import { config } from './config/index.js';

/** Versione corrente di Termini e Privacy (per il versioning dei consensi). */
export const TERMS_VERSION = '2026-01-draft';
export const PRIVACY_VERSION = '2026-01-draft';

/** Durate dei token monouso. */
export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24h
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 60 min

/** Lockout progressivo sul login. */
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_LOCK_BASE_MS = 5 * 60 * 1000; // 5 min, raddoppia a ogni blocco

export const APP_NAME = config.APP_NAME;

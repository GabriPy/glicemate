/**
 * Codici di errore API. L'API non restituisce MAI stringhe localizzate:
 * restituisce un codice stabile + eventuali dettagli. Il frontend traduce il
 * codice tramite le chiavi i18n (namespace "errors"). Questo tiene la
 * localizzazione fuori dal backend e permette all'utente di cambiare lingua
 * senza toccare le risposte del server.
 */
export const ErrorCode = {
  // Generici
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  CSRF_INVALID: 'CSRF_INVALID',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',

  // Auth
  AUTH_INVALID_CREDENTIALS: 'AUTH_INVALID_CREDENTIALS',
  AUTH_EMAIL_NOT_VERIFIED: 'AUTH_EMAIL_NOT_VERIFIED',
  AUTH_ACCOUNT_LOCKED: 'AUTH_ACCOUNT_LOCKED',
  AUTH_ACCOUNT_SUSPENDED: 'AUTH_ACCOUNT_SUSPENDED',
  AUTH_SESSION_EXPIRED: 'AUTH_SESSION_EXPIRED',
  AUTH_2FA_REQUIRED: 'AUTH_2FA_REQUIRED',
  AUTH_2FA_INVALID: 'AUTH_2FA_INVALID',
  AUTH_2FA_ALREADY_ENABLED: 'AUTH_2FA_ALREADY_ENABLED',
  AUTH_2FA_NOT_ENABLED: 'AUTH_2FA_NOT_ENABLED',

  // Registrazione / verifica
  USER_EMAIL_TAKEN: 'USER_EMAIL_TAKEN',
  USER_USERNAME_TAKEN: 'USER_USERNAME_TAKEN',
  USER_PASSWORD_TOO_WEAK: 'USER_PASSWORD_TOO_WEAK',
  USER_MIN_AGE_REQUIRED: 'USER_MIN_AGE_REQUIRED',
  USER_TERMS_NOT_ACCEPTED: 'USER_TERMS_NOT_ACCEPTED',
  // Termini/Privacy aggiornati: l'utente deve riaccettare.
  LEGAL_ACCEPTANCE_REQUIRED: 'LEGAL_ACCEPTANCE_REQUIRED',
  // Consenso esplicito al trattamento dei dati sanitari mancante o revocato.
  CONSENT_REQUIRED: 'CONSENT_REQUIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',

  // Integrazione provider glicemico (Gluroo)
  GLUROO_NOT_CONFIGURED: 'GLUROO_NOT_CONFIGURED',
  GLUROO_AUTH_FAILED: 'GLUROO_AUTH_FAILED',
  GLUROO_UNAVAILABLE: 'GLUROO_UNAVAILABLE',
  GLUROO_URL_NOT_ALLOWED: 'GLUROO_URL_NOT_ALLOWED',
  GLUROO_CREDENTIALS_REQUIRED: 'GLUROO_CREDENTIALS_REQUIRED',

  // Configurazione / feature non ancora disponibili
  NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',

  // Condivisione caregiver
  SHARE_SELF: 'SHARE_SELF',
  SHARE_ALREADY: 'SHARE_ALREADY',
} as const;

export type ErrorCodeType = (typeof ErrorCode)[keyof typeof ErrorCode];

/** Codici HTTP associati ai codici di errore applicativi. */
const STATUS_BY_CODE: Record<ErrorCodeType, number> = {
  INTERNAL_ERROR: 500,
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  CSRF_INVALID: 403,
  PAYLOAD_TOO_LARGE: 413,

  AUTH_INVALID_CREDENTIALS: 401,
  AUTH_EMAIL_NOT_VERIFIED: 403,
  AUTH_ACCOUNT_LOCKED: 423,
  AUTH_ACCOUNT_SUSPENDED: 403,
  AUTH_SESSION_EXPIRED: 401,
  AUTH_2FA_REQUIRED: 401,
  AUTH_2FA_INVALID: 401,
  AUTH_2FA_ALREADY_ENABLED: 409,
  AUTH_2FA_NOT_ENABLED: 400,

  USER_EMAIL_TAKEN: 409,
  USER_USERNAME_TAKEN: 409,
  USER_PASSWORD_TOO_WEAK: 400,
  USER_MIN_AGE_REQUIRED: 400,
  USER_TERMS_NOT_ACCEPTED: 400,
  LEGAL_ACCEPTANCE_REQUIRED: 403,
  CONSENT_REQUIRED: 403,
  TOKEN_INVALID: 400,
  TOKEN_EXPIRED: 400,

  GLUROO_NOT_CONFIGURED: 400,
  GLUROO_AUTH_FAILED: 400,
  GLUROO_UNAVAILABLE: 502,
  GLUROO_URL_NOT_ALLOWED: 400,
  GLUROO_CREDENTIALS_REQUIRED: 400,

  NOT_IMPLEMENTED: 501,

  SHARE_SELF: 400,
  SHARE_ALREADY: 409,
};

/** Errore applicativo tipizzato. */
export class AppError extends Error {
  readonly code: ErrorCodeType;
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(code: ErrorCodeType, details?: unknown, message?: string) {
    super(message ?? code);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = STATUS_BY_CODE[code] ?? 500;
    this.details = details;
  }
}

export function httpStatusFor(code: ErrorCodeType): number {
  return STATUS_BY_CODE[code] ?? 500;
}

import { APP_NAME } from './branding';

/** Errore API tipizzato: porta il codice errore che il frontend traduce. */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: string, status: number, details?: unknown) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const BASE_URL = '/api';

function readCookie(name: string): string | null {
  const match = document.cookie.match(
    new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()[\]\\/+^])/g, '\\$1') + '=([^;]*)'),
  );
  return match ? decodeURIComponent(match[1]!) : null;
}

/** Nome del cookie CSRF derivato dallo slug del brand (coerente col backend). */
const CSRF_COOKIE = `${APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, '')}_csrf`;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Wrapper fetch: invia i cookie (same-origin), aggiunge l'header CSRF per i
 * metodi che modificano stato e normalizza gli errori dell'API.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (method !== 'GET') {
    const csrf = readCookie(CSRF_COOKIE);
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'same-origin',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const code = (payload?.error?.code as string) ?? 'INTERNAL_ERROR';
    const details = payload?.error?.details;
    throw new ApiError(code, response.status, details);
  }

  return payload as T;
}

/** Assicura che esista il cookie CSRF (chiamata d'avvio del frontend). */
export async function ensureCsrf(): Promise<void> {
  try {
    await apiRequest<{ csrfToken: string }>('/auth/csrf');
  } catch {
    // Non bloccante: le richieste successive senza token verranno rifiutate.
  }
}

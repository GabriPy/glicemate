import { assertPublicProviderUrl } from '../../lib/ssrf.js';

/**
 * Client verso il provider glicemico (Gluroo/Nightscout).
 *
 * Contratto Gluroo/Nightscout:
 *   GET {baseUrl}/api/v1/entries/sgv.json?count=N
 * dove `sgv` e' la glicemia in mg/dL e `date` un timestamp epoch in ms.
 * Gluroo puo' richiedere insieme gli header api-secret e Authorization: Bearer.
 *
 * La base URL e' per-utente: in produzione punta all'istanza Gluroo/Nightscout
 * dell'utente; in sviluppo al mock. Nessun altro servizio esterno e' contattato.
 */

export interface GlurooCredentials {
  /** Token API inviato come Bearer. */
  token?: string;
  /** Valore inviato nell'header api-secret. */
  apiSecretHeader?: string;
  username?: string;
  password?: string;
}

export interface GlurooEntry {
  valueMgdl: number;
  trend: string | null;
  measuredAt: Date;
}

export type GlurooErrorKind = 'network' | 'auth' | 'server' | 'parse' | 'url';

export class GlurooError extends Error {
  readonly kind: GlurooErrorKind;

  constructor(kind: GlurooErrorKind, message: string) {
    super(message);
    this.name = 'GlurooError';
    this.kind = kind;
  }
}

const REQUEST_TIMEOUT_MS = 15_000;
const TREND_BY_NUMBER: Record<number, string> = {
  1: 'RISING_FAST',
  2: 'RISING',
  3: 'RISING_SLOW',
  4: 'FLAT',
  5: 'FALLING_SLOW',
  6: 'FALLING',
  7: 'FALLING_FAST',
};
const TREND_BY_NAME: Record<string, string> = {
  DOUBLEUP: 'RISING_FAST',
  SINGLEUP: 'RISING',
  FORTYFIVEUP: 'RISING_SLOW',
  FLAT: 'FLAT',
  FORTYFIVEDOWN: 'FALLING_SLOW',
  SINGLEDOWN: 'FALLING',
  DOUBLEDOWN: 'FALLING_FAST',
  UP: 'RISING',
  DOWN: 'FALLING',
  NONE: 'FLAT',
  NOTCOMPUTABLE: 'FLAT',
};

function buildHeaders(creds: GlurooCredentials): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (creds.apiSecretHeader) {
    headers['api-secret'] = creds.apiSecretHeader;
  }
  if (creds.token) {
    headers.Authorization = `Bearer ${creds.token}`;
  } else if (creds.username) {
    const basic = Buffer.from(
      `${creds.username}:${creds.password ?? ''}`,
    ).toString('base64');
    headers.Authorization = `Basic ${basic}`;
  }
  return headers;
}

function normalizeTrend(raw: unknown): string {
  if (typeof raw === 'number') return TREND_BY_NUMBER[raw] ?? 'FLAT';
  if (typeof raw !== 'string') return 'FLAT';
  const normalized = raw.toUpperCase().replace(/[\s_]/g, '');
  return TREND_BY_NAME[normalized] ?? 'FLAT';
}

async function requestJson(
  baseUrl: string,
  path: string,
  creds: GlurooCredentials,
): Promise<unknown> {
  let url: URL;
  try {
    if (process.env.NODE_ENV === 'production') {
      await assertPublicProviderUrl(baseUrl);
    }
    url = new URL(`${baseUrl.replace(/\/+$/, '')}${path}`);
  } catch {
    throw new GlurooError('url', 'URL del provider non ammesso');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: buildHeaders(creds),
      signal: controller.signal,
      // I redirect sono un classico bypass delle allowlist SSRF.
      redirect: 'error',
    });
  } catch (err) {
    throw new GlurooError(
      'network',
      err instanceof Error ? err.message : 'Errore di rete',
    );
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 401 || response.status === 403) {
    throw new GlurooError('auth', `Autenticazione rifiutata (${response.status})`);
  }
  if (!response.ok) {
    throw new GlurooError('server', `Risposta non valida (${response.status})`);
  }

  try {
    return (await response.json()) as unknown;
  } catch {
    throw new GlurooError('parse', 'JSON non valido');
  }
}

function toEntry(raw: unknown): GlurooEntry | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;

  const sgv = Number(obj.sgv ?? obj.value ?? obj.valueMgdl);
  const dateRaw = obj.dateString ?? obj.date ?? obj.measuredAt ?? obj.timestamp;
  const dateMs = typeof dateRaw === 'number' ? dateRaw : Date.parse(String(dateRaw));

  if (!Number.isFinite(sgv) || sgv <= 0 || sgv > 1000) return null;
  if (!Number.isFinite(dateMs)) return null;

  const trendRaw = obj.trend ?? obj.direction;
  const trend = normalizeTrend(trendRaw);

  return {
    valueMgdl: Math.round(sgv),
    trend,
    measuredAt: new Date(dateMs),
  };
}

/** Recupera le ultime `count` letture, ordinate dalla piu' recente. */
export async function fetchEntries(
  baseUrl: string,
  creds: GlurooCredentials,
  count = 288,
): Promise<GlurooEntry[]> {
  const payload = await requestJson(
    baseUrl,
    `/api/v1/entries/sgv.json?count=${encodeURIComponent(String(count))}`,
    creds,
  );

  const list = Array.isArray(payload)
    ? payload
    : typeof payload === 'object' && payload !== null && 'entries' in payload
      ? (payload as { entries: unknown }).entries
      : payload;

  if (!Array.isArray(list)) {
    throw new GlurooError('parse', 'Formato delle letture inatteso');
  }

  return list
    .map(toEntry)
    .filter((e): e is GlurooEntry => e !== null)
    .sort((a, b) => b.measuredAt.getTime() - a.measuredAt.getTime());
}

/** Verifica la connettivita'/credenziali recuperando l'ultima lettura. */
export async function fetchLatest(
  baseUrl: string,
  creds: GlurooCredentials,
): Promise<GlurooEntry | null> {
  const entries = await fetchEntries(baseUrl, creds, 1);
  return entries[0] ?? null;
}

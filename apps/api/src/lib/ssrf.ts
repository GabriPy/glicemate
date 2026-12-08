import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

/**
 * Validazione degli URL dei provider glicemici. Il server fa una richiesta
 * verso un URL scelto dall'utente: senza questi controlli sarebbe una SSRF
 * verso localhost, rete interna o metadata cloud.
 *
 * Regole: solo HTTPS, niente credenziali nell'URL, niente host locali/privati
 * né IPv4/IPv6 riservati. I redirect vengono rifiutati a monte (fetch
 * `redirect: 'error'`).
 */

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return true;
  }
  const [a, b, c] = parts as [number, number, number, number];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') ||
      normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true;
  }
  // IPv4-mapped IPv6 (::ffff:127.0.0.1, ::ffff:7f00:1, ...). Rifiutiamo tutta
  // la forma mapped: un provider pubblico non ne ha bisogno.
  if (normalized.startsWith('::ffff:')) return true;
  return false;
}

/** True per IP privati, loopback, link-local, CGNAT, multicast e riservati. */
export function isPrivateIp(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return isPrivateIpv4(ip);
  if (family === 6) return isPrivateIpv6(ip);
  return true;
}

function isForbiddenHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home') ||
    host.endsWith('.lan') ||
    host === 'metadata.google.internal'
  );
}

/**
 * Valida la forma dell'URL. Non fa DNS: usata anche nei test e per un errore
 * immediato prima di chiamare la rete.
 */
export function assertSafeProviderUrlShape(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('URL non valido');
  }
  if (url.protocol !== 'https:') throw new Error('Solo HTTPS');
  if (url.username || url.password) throw new Error('Credenziali nell’URL non ammesse');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isForbiddenHostname(host)) throw new Error('Host non ammesso');
  if (isIP(host) && isPrivateIp(host)) {
    throw new Error('Indirizzo IP privato non ammesso');
  }
  return url;
}

/**
 * Valida URL + risoluzione DNS. In produzione va chiamata prima di ogni fetch.
 * Non elimina del tutto il DNS rebinding (la risoluzione avviene di nuovo nel
 * fetch), ma blocca host interni, IP letterali e redirect.
 */
export async function assertPublicProviderUrl(raw: string): Promise<URL> {
  const url = assertSafeProviderUrlShape(raw);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host)) return url;

  const addresses = await lookup(host, { all: true, verbatim: true });
  if (addresses.length === 0) throw new Error('Host non risolvibile');
  if (addresses.some((entry) => isPrivateIp(entry.address))) {
    throw new Error('Host risolve a un indirizzo privato');
  }
  return url;
}

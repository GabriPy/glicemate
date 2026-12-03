/**
 * Utility di connessione per gli script di backup/ripristino.
 * Deriva i parametri da DATABASE_URL oppure dalle variabili POSTGRES_*.
 */

function parts() {
  const raw = process.env.DATABASE_URL;
  if (raw) {
    const u = new URL(raw);
    return {
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      host: u.hostname,
      port: u.port || '5432',
      database: u.pathname.replace(/^\//, ''),
    };
  }
  return {
    user: process.env.POSTGRES_USER ?? 'glicemate',
    password: process.env.POSTGRES_PASSWORD ?? '',
    host: process.env.POSTGRES_HOST ?? 'glicemate-db',
    port: process.env.POSTGRES_PORT ?? '5432',
    database: process.env.POSTGRES_DB ?? 'glicemate',
  };
}

/** Costruisce una connection string per un database specifico. */
export function pgUrl(database) {
  const p = parts();
  const auth = p.password
    ? `${encodeURIComponent(p.user)}:${encodeURIComponent(p.password)}`
    : encodeURIComponent(p.user);
  return `postgres://${auth}@${p.host}:${p.port}/${database}`;
}

/** Nome del database applicativo di default. */
export function defaultDatabase() {
  return parts().database;
}

/** Nome del database di manutenzione (sempre presente nelle immagini postgres). */
export function maintenanceDatabase() {
  return process.env.POSTGRES_MAINTENANCE_DB ?? 'postgres';
}

/** Formattazione date e orari localizzata, senza dipendenze esterne. */

export function formatClock(value: string | number | Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function formatWeekday(
  value: string | number | Date,
  locale: string,
): string {
  const formatted = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(value));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatDay(
  value: string | number | Date,
  locale: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(new Date(value));
}

/** "5 min fa", "2 h fa", "ieri"... */
export function formatRelative(
  value: string | number | Date,
  locale: string,
  now: number = Date.now(),
): string {
  const date = new Date(value);
  const diffSeconds = (date.getTime() - now) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const abs = Math.abs(diffSeconds);

  if (abs < 60) return rtf.format(Math.round(diffSeconds), 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSeconds / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.round(diffSeconds / 3600), 'hour');
  if (abs < 604_800) return rtf.format(Math.round(diffSeconds / 86_400), 'day');
  return rtf.format(Math.round(diffSeconds / 604_800), 'week');
}

/** Chiave giorno locale (per raggruppare la timeline). */
export function dayKey(value: string | number | Date): string {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

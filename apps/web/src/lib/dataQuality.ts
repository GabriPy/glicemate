import type { Reading } from '@/api/glucose';

export interface DataQuality {
  /** Letture effettivamente presenti nell'intervallo. */
  count: number;
  /** Letture attese ipotizzando un intervallo di 5 minuti. */
  expected: number;
  /** Percentuale di copertura (0-100). */
  coverage: number;
  /** Interruzioni superiori alla soglia (default 20 minuti). */
  gaps: number;
  longestGapMinutes: number;
  lastReadingAt: string | null;
  staleMinutes: number | null;
}

const DEFAULT_INTERVAL_MINUTES = 5;
const GAP_THRESHOLD_MINUTES = 20;

/**
 * Qualità del dato calcolata nel browser sulle letture già presenti.
 * Non viene persistita: serve solo a rendere trasparente la copertura.
 */
export function computeDataQuality(
  readings: Reading[],
  windowStart: number,
  windowEnd: number,
  now: number = Date.now(),
): DataQuality {
  const times = readings
    .map((reading) => new Date(reading.measuredAt).getTime())
    .filter((time) => time >= windowStart && time <= windowEnd)
    .sort((a, b) => a - b);

  const spanMinutes = Math.max(0, (windowEnd - windowStart) / 60_000);
  const expected = Math.max(
    1,
    Math.floor(spanMinutes / DEFAULT_INTERVAL_MINUTES) + 1,
  );

  let gaps = 0;
  let longestGapMinutes = 0;
  for (let index = 1; index < times.length; index += 1) {
    const gap = (times[index]! - times[index - 1]!) / 60_000;
    if (gap > GAP_THRESHOLD_MINUTES) {
      gaps += 1;
      if (gap > longestGapMinutes) longestGapMinutes = gap;
    }
  }

  const lastReadingAt = times.length ? new Date(times.at(-1)!).toISOString() : null;
  const staleMinutes = times.length
    ? Math.max(0, Math.round((now - times.at(-1)!) / 60_000))
    : null;

  return {
    count: times.length,
    expected,
    coverage: Math.min(100, Math.round((times.length / expected) * 100)),
    gaps,
    longestGapMinutes: Math.round(longestGapMinutes),
    lastReadingAt,
    staleMinutes,
  };
}

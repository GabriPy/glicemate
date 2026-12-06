import type { Reading } from '@/api/glucose';

export interface DataQuality {
  /** Letture effettivamente presenti nell'intervallo. */
  count: number;
  /** Letture attese in base all'intervallo tipico osservato. */
  expected: number;
  /** Intervallo tipico tra due letture, in minuti. */
  intervalMinutes: number;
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

  // Il sensore puo' pubblicare ogni 1, 5 o 15 minuti. Usare un intervallo
  // fisso di 5 minuti falsava la copertura (es. 113 letture su 27 "attese").
  const intervals: number[] = [];
  for (let index = 1; index < times.length; index += 1) {
    const gap = (times[index]! - times[index - 1]!) / 60_000;
    if (gap > 0 && gap <= GAP_THRESHOLD_MINUTES) intervals.push(gap);
  }
  intervals.sort((a, b) => a - b);

  const medianInterval = intervals.length
    ? intervals[Math.floor(intervals.length / 2)]!
    : DEFAULT_INTERVAL_MINUTES;
  const intervalMinutes = Math.min(15, Math.max(1, medianInterval));

  const expected = Math.max(
    1,
    Math.floor(spanMinutes / intervalMinutes) + 1,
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
    intervalMinutes,
    coverage: Math.min(100, Math.round((times.length / expected) * 100)),
    gaps,
    longestGapMinutes: Math.round(longestGapMinutes),
    lastReadingAt,
    staleMinutes,
  };
}

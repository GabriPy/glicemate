import type { Reading } from '@/api/glucose';
import type { GlucoseRanges } from '@/api/settings';
import { classifyGlucose } from '@/lib/glucose';
import { dayKey } from '@/lib/format';

export interface DailySummary {
  key: string;
  count: number;
  average: number;
  timeInRange: number;
  min: number;
  max: number;
}

/** Riepilogo per giorno locale, dal più vecchio al più recente. */
export function buildDailySummaries(
  readings: Reading[],
  ranges: GlucoseRanges,
): DailySummary[] {
  const map = new Map<string, Reading[]>();
  for (const reading of readings) {
    const key = dayKey(reading.measuredAt);
    const list = map.get(key);
    if (list) list.push(reading);
    else map.set(key, [reading]);
  }

  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => {
      let sum = 0;
      let min = Number.POSITIVE_INFINITY;
      let max = 0;
      let inRange = 0;
      for (const reading of list) {
        const value = reading.valueMgdl;
        sum += value;
        if (value < min) min = value;
        if (value > max) max = value;
        if (classifyGlucose(value, ranges) === 'in_range') inRange += 1;
      }
      return {
        key,
        count: list.length,
        average: sum / list.length,
        timeInRange: (inRange / list.length) * 100,
        min,
        max,
      };
    });
}

export interface ProfileBucket {
  /** Minuto locale di inizio bucket (0-1439). */
  minute: number;
  count: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

function percentile(sorted: number[], fraction: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0]!;
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const weight = position - lower;
  return sorted[lower]! * (1 - weight) + sorted[upper]! * weight;
}

/**
 * Profilo medio per ora del giorno (stile AGP): per ogni bucket calcola
 * i percentili 10/25/50/75/90 delle letture nel periodo.
 */
export function buildDailyProfile(
  readings: Reading[],
  bucketMinutes = 30,
): ProfileBucket[] {
  const bucketCount = Math.ceil(1440 / bucketMinutes);
  const buckets: number[][] = Array.from({ length: bucketCount }, () => []);

  for (const reading of readings) {
    const date = new Date(reading.measuredAt);
    const minute = date.getHours() * 60 + date.getMinutes();
    const index = Math.min(bucketCount - 1, Math.floor(minute / bucketMinutes));
    buckets[index]!.push(reading.valueMgdl);
  }

  return buckets.map((values, index) => {
    const sorted = [...values].sort((a, b) => a - b);
    return {
      minute: index * bucketMinutes,
      count: sorted.length,
      p10: percentile(sorted, 0.1),
      p25: percentile(sorted, 0.25),
      p50: percentile(sorted, 0.5),
      p75: percentile(sorted, 0.75),
      p90: percentile(sorted, 0.9),
    };
  });
}

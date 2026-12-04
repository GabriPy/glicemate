import type { Reading } from '@/api/glucose';
import type { GlucoseRanges } from '@/api/settings';
import { classifyGlucose, type GlucoseBand } from '@/lib/glucose';

export interface GlucoseStats {
  count: number;
  average: number;
  min: number;
  max: number;
  /** Percentuale di letture nel target (0-100). */
  timeInRange: number;
  lowPercent: number;
  highPercent: number;
  /** Coefficiente di variazione in percentuale. */
  cv: number;
  /** Glucose Management Indicator stimato (%). */
  gmi: number;
  bands: Record<GlucoseBand, number>;
}

const EMPTY_BANDS: Record<GlucoseBand, number> = {
  very_low: 0,
  low: 0,
  in_range: 0,
  high: 0,
  very_high: 0,
};

/**
 * Statistiche descrittive sulle letture fornite (gia' filtrate per intervallo).
 * Le formule sono quelle standard usate nei report CGM: TIR, CV e GMI.
 */
export function computeGlucoseStats(
  readings: Reading[],
  ranges: GlucoseRanges,
): GlucoseStats {
  const count = readings.length;
  if (count === 0) {
    return {
      count: 0,
      average: 0,
      min: 0,
      max: 0,
      timeInRange: 0,
      lowPercent: 0,
      highPercent: 0,
      cv: 0,
      gmi: 0,
      bands: { ...EMPTY_BANDS },
    };
  }

  let sum = 0;
  let min = Number.POSITIVE_INFINITY;
  let max = 0;
  const bands: Record<GlucoseBand, number> = { ...EMPTY_BANDS };

  for (const reading of readings) {
    const value = reading.valueMgdl;
    sum += value;
    if (value < min) min = value;
    if (value > max) max = value;
    bands[classifyGlucose(value, ranges)] += 1;
  }

  const average = sum / count;
  let variance = 0;
  for (const reading of readings) {
    variance += (reading.valueMgdl - average) ** 2;
  }
  const sd = Math.sqrt(variance / count);
  const cv = average > 0 ? (sd / average) * 100 : 0;
  const gmi = 3.31 + 0.02392 * average;

  const lowCount = bands.very_low + bands.low;
  const highCount = bands.high + bands.very_high;

  return {
    count,
    average,
    min,
    max,
    timeInRange: (bands.in_range / count) * 100,
    lowPercent: (lowCount / count) * 100,
    highPercent: (highCount / count) * 100,
    cv,
    gmi,
    bands,
  };
}

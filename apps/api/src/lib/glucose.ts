import type { GlucoseRanges } from '../db/schema/settings.js';

/**
 * Unita' canonica: mg/dL. La conversione avviene SOLO in visualizzazione/export.
 * Fattore standard: 1 mmol/L = 18.0182 mg/dL.
 */
export const MGDL_PER_MMOL = 18.0182;

export type GlucoseUnit = 'mg_dl' | 'mmol_l';

export function mgdlToMmol(mgdl: number): number {
  return Math.round((mgdl / MGDL_PER_MMOL) * 10) / 10;
}

export function mmolToMgdl(mmol: number): number {
  return Math.round(mmol * MGDL_PER_MMOL);
}

export function convertFromMgdl(
  mgdl: number,
  unit: GlucoseUnit,
): number {
  return unit === 'mmol_l' ? mgdlToMmol(mgdl) : mgdl;
}

export function convertToMgdl(value: number, unit: GlucoseUnit): number {
  return unit === 'mmol_l' ? mmolToMgdl(value) : value;
}

/** Le 5 fasce cliniche. */
export type GlucoseBand = 'very_low' | 'low' | 'in_range' | 'high' | 'very_high';

/**
 * Classifica un valore mg/dL nelle 5 fasce.
 * Regola: veryLow se < veryLow; low se [veryLow, low); in_range se
 * [low, high]; high se (high, veryHigh]; very_high se > veryHigh.
 */
export function classifyGlucose(value: number, ranges: GlucoseRanges): GlucoseBand {
  if (value < ranges.veryLow) return 'very_low';
  if (value < ranges.low) return 'low';
  if (value <= ranges.high) return 'in_range';
  if (value <= ranges.veryHigh) return 'high';
  return 'very_high';
}

/**
 * Verifica la coerenza dei limiti: veryLow < low < high < veryHigh.
 * (La validazione applicativa per l'input utente passa da Zod, ma questa
 * funzione e' riutilizzabile lato dominio e nei test.)
 */
export function areRangesCoherent(ranges: GlucoseRanges): boolean {
  return (
    ranges.veryLow < ranges.low &&
    ranges.low < ranges.high &&
    ranges.high < ranges.veryHigh
  );
}

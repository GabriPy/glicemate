/**
 * Conversioni e classificazione della glicemia lato frontend.
 * L'unita' canonica resta mg/dL: la conversione avviene solo per la
 * visualizzazione e per gli input in mmol/L.
 */
export const MGDL_PER_MMOL = 18.0182;

export type GlucoseUnit = 'mg_dl' | 'mmol_l';

export type GlucoseBand = 'very_low' | 'low' | 'in_range' | 'high' | 'very_high';

export interface GlucoseRangeSet {
  veryLow: number;
  low: number;
  high: number;
  veryHigh: number;
}

export function mgdlToMmol(mgdl: number): number {
  return Math.round((mgdl / MGDL_PER_MMOL) * 10) / 10;
}

export function mmolToMgdl(mmol: number): number {
  return Math.round(mmol * MGDL_PER_MMOL);
}

/** Converte un valore mg/dL nell'unita' scelta (per la visualizzazione). */
export function fromMgdl(mgdl: number, unit: GlucoseUnit): number {
  return unit === 'mmol_l' ? mgdlToMmol(mgdl) : mgdl;
}

/** Converte un valore espresso nell'unita' scelta in mg/dL (per il salvataggio). */
export function toMgdl(value: number, unit: GlucoseUnit): number {
  return unit === 'mmol_l' ? mmolToMgdl(value) : value;
}

/** Classificazione clinica client-side (stessa soglia del backend). */
export function classifyGlucose(valueMgdl: number, ranges: GlucoseRangeSet): GlucoseBand {
  if (valueMgdl < ranges.veryLow) return 'very_low';
  if (valueMgdl < ranges.low) return 'low';
  if (valueMgdl > ranges.veryHigh) return 'very_high';
  if (valueMgdl > ranges.high) return 'high';
  return 'in_range';
}

export function isOutOfRange(band: GlucoseBand): boolean {
  return band !== 'in_range';
}

const BAND_TEXT_CLASS: Record<GlucoseBand, string> = {
  very_low: 'text-glucose-veryLow',
  low: 'text-glucose-low',
  in_range: 'text-glucose-inRange',
  high: 'text-glucose-high',
  very_high: 'text-glucose-veryHigh',
};

const BAND_BG_CLASS: Record<GlucoseBand, string> = {
  very_low: 'bg-glucose-veryLow/10',
  low: 'bg-glucose-low/10',
  in_range: 'bg-glucose-inRange/10',
  high: 'bg-glucose-high/10',
  very_high: 'bg-glucose-veryHigh/10',
};

const BAND_BADGE_VARIANT: Record<GlucoseBand, 'success' | 'warning' | 'danger'> = {
  very_low: 'danger',
  low: 'warning',
  in_range: 'success',
  high: 'warning',
  very_high: 'danger',
};

const BAND_LABEL_KEY: Record<GlucoseBand, string> = {
  very_low: 'bandVeryLow',
  low: 'bandLow',
  in_range: 'bandInRange',
  high: 'bandHigh',
  very_high: 'bandVeryHigh',
};

export function bandTextClass(band: GlucoseBand): string {
  return BAND_TEXT_CLASS[band];
}

export function bandBgClass(band: GlucoseBand): string {
  return BAND_BG_CLASS[band];
}

export function bandBadgeVariant(band: GlucoseBand): 'success' | 'warning' | 'danger' {
  return BAND_BADGE_VARIANT[band];
}

/** Chiave i18n (namespace `glucose`) dell'etichetta della fascia. */
export function bandLabelKey(band: GlucoseBand): string {
  return BAND_LABEL_KEY[band];
}

/** Formatta un valore mg/dL nell'unita' scelta con simbolo. */
export function formatGlucose(mgdl: number, unit: GlucoseUnit): string {
  const value = fromMgdl(mgdl, unit);
  return unit === 'mmol_l' ? value.toFixed(1) : String(Math.round(value));
}

export function glucoseUnitLabel(unit: GlucoseUnit): string {
  return unit === 'mmol_l' ? 'mmol/L' : 'mg/dL';
}

export type TrendDirection = 'up' | 'down' | 'flat' | 'unknown';

/** Direzione del trend dichiarata dal sensore (formato Nightscout). */
export function trendDirection(trend: string | null | undefined): TrendDirection {
  if (!trend) return 'unknown';
  const normalized = trend.toLowerCase();
  if (normalized.includes('doubleup') || normalized.includes('singleup') || normalized === 'up') {
    return 'up';
  }
  if (
    normalized.includes('doubledown') ||
    normalized.includes('singledown') ||
    normalized === 'down'
  ) {
    return 'down';
  }
  if (normalized.includes('fortyfiveup')) return 'up';
  if (normalized.includes('fortyfivedown')) return 'down';
  if (normalized.includes('flat')) return 'flat';
  return 'unknown';
}

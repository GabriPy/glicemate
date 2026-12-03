/**
 * Conversioni glicemia lato frontend. L'unita' canonica resta mg/dL:
 * la conversione avviene solo per la visualizzazione e l'input in mmol/L.
 */
export const MGDL_PER_MMOL = 18.0182;

export type GlucoseUnit = 'mg_dl' | 'mmol_l';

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

/** Fasce cliniche e relative classi di colore (verde/rosso sono dello stato). */
export type GlucoseBand = 'very_low' | 'low' | 'in_range' | 'high' | 'very_high';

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

export function bandTextClass(band: GlucoseBand): string {
  return BAND_TEXT_CLASS[band];
}

export function bandBgClass(band: GlucoseBand): string {
  return BAND_BG_CLASS[band];
}

/** Formatta un valore mg/dL nell'unita' scelta con simbolo. */
export function formatGlucose(mgdl: number, unit: GlucoseUnit): string {
  const value = fromMgdl(mgdl, unit);
  return unit === 'mmol_l' ? value.toFixed(1) : String(value);
}

export function glucoseUnitLabel(unit: GlucoseUnit): string {
  return unit === 'mmol_l' ? 'mmol/L' : 'mg/dL';
}


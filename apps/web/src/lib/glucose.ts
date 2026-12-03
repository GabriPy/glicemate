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

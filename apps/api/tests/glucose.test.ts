import { describe, it, expect } from 'vitest';
import {
  classifyGlucose,
  mgdlToMmol,
  mmolToMgdl,
  convertFromMgdl,
  areRangesCoherent,
} from '../src/lib/glucose.js';
import { DEFAULT_GLUCOSE_RANGES } from '../src/db/schema/settings.js';

describe('conversione mg/dL <-> mmol/L', () => {
  it('converte mg/dL in mmol/L', () => {
    expect(mgdlToMmol(180)).toBe(10);
    expect(mgdlToMmol(90)).toBe(5);
    expect(mgdlToMmol(70)).toBe(3.9);
  });

  it('converte mmol/L in mg/dL', () => {
    expect(mmolToMgdl(10)).toBe(180);
    expect(mmolToMgdl(5.5)).toBe(99);
  });

  it('convertFromMgdl rispetta l\'unita\' scelta', () => {
    expect(convertFromMgdl(126, 'mg_dl')).toBe(126);
    expect(convertFromMgdl(126, 'mmol_l')).toBe(7);
  });
});

describe('classificazione delle fasce glicemiche', () => {
  const r = DEFAULT_GLUCOSE_RANGES; // 54 / 70 / 180 / 250

  it('classifica correttamente i valori di confine', () => {
    expect(classifyGlucose(53, r)).toBe('very_low');
    expect(classifyGlucose(54, r)).toBe('low');
    expect(classifyGlucose(69, r)).toBe('low');
    expect(classifyGlucose(70, r)).toBe('in_range');
    expect(classifyGlucose(180, r)).toBe('in_range');
    expect(classifyGlucose(181, r)).toBe('high');
    expect(classifyGlucose(250, r)).toBe('high');
    expect(classifyGlucose(251, r)).toBe('very_high');
  });
});

describe('coerenza dei limiti', () => {
  it('accetta i default e rifiuta range incoerenti', () => {
    expect(areRangesCoherent(DEFAULT_GLUCOSE_RANGES)).toBe(true);
    expect(
      areRangesCoherent({ veryLow: 70, low: 60, high: 180, veryHigh: 250 }),
    ).toBe(false);
  });
});

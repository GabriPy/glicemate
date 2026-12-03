import { describe, it, expect } from 'vitest';
import {
  createCarbSchema,
  createInsulinSchema,
  createNoteSchema,
  rangeQuerySchema,
} from '../src/modules/events/schemas.js';

describe('schemi evento: insulina', () => {
  it('applica i default e accetta valori validi', () => {
    const parsed = createInsulinSchema.parse({
      units: 4.5,
      takenAt: '2026-01-01T08:00:00.000Z',
    });
    expect(parsed.kind).toBe('bolus');
    expect(parsed.units).toBe(4.5);
  });

  it('rifiuta dosi non positive o fuori scala', () => {
    const base = { takenAt: '2026-01-01T08:00:00.000Z' };
    expect(createInsulinSchema.safeParse({ units: 0, ...base }).success).toBe(false);
    expect(createInsulinSchema.safeParse({ units: 500, ...base }).success).toBe(false);
    expect(
      createInsulinSchema.safeParse({ units: 4, kind: 'invalid', ...base }).success,
    ).toBe(false);
  });
});

describe('schemi evento: carboidrati e note', () => {
  it('richiede grammi interi positivi', () => {
    const takenAt = '2026-01-01T08:00:00.000Z';
    expect(createCarbSchema.safeParse({ grams: 30, takenAt }).success).toBe(true);
    expect(createCarbSchema.safeParse({ grams: 0, takenAt }).success).toBe(false);
    expect(createCarbSchema.safeParse({ grams: 12.5, takenAt }).success).toBe(false);
  });

  it('richiede un testo non vuoto', () => {
    const takenAt = '2026-01-01T08:00:00.000Z';
    expect(createNoteSchema.safeParse({ text: 'Ciao', takenAt }).success).toBe(true);
    expect(createNoteSchema.safeParse({ text: '', takenAt }).success).toBe(false);
  });
});

describe('schema range', () => {
  it('imposta il limite di default e clampa gli estremi', () => {
    expect(rangeQuerySchema.parse({}).limit).toBe(200);
    expect(rangeQuerySchema.safeParse({ limit: 5000 }).success).toBe(false);
  });
});

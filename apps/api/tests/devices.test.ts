import { describe, it, expect } from 'vitest';
import {
  createDeviceSchema,
  deviceQuerySchema,
  updateDeviceSchema,
} from '../src/modules/devices/schemas.js';

describe('schema dispositivo', () => {
  it('accetta un sensore con durata e rifiuta durate fuori scala', () => {
    const base = { kind: 'sensor', startedAt: '2026-01-01T00:00:00.000Z' };
    expect(createDeviceSchema.safeParse({ ...base, durationDays: 14 }).success).toBe(true);
    expect(createDeviceSchema.safeParse({ ...base, durationDays: 0 }).success).toBe(false);
    expect(createDeviceSchema.safeParse({ ...base, durationDays: 400 }).success).toBe(false);
  });

  it('consente endedAt nullo o valorizzato in aggiornamento', () => {
    expect(updateDeviceSchema.safeParse({ endedAt: null }).success).toBe(true);
    expect(
      updateDeviceSchema.safeParse({ endedAt: '2026-01-10T00:00:00.000Z' }).success,
    ).toBe(true);
  });
});

describe('query dispositivi', () => {
  it('interpreta correttamente activeOnly testuale', () => {
    expect(deviceQuerySchema.parse({ activeOnly: 'true' }).activeOnly).toBe(true);
    expect(deviceQuerySchema.parse({ activeOnly: 'false' }).activeOnly).toBe(false);
    expect(deviceQuerySchema.parse({}).activeOnly).toBe(false);
  });

  it('filtra per tipo e limita il numero di risultati', () => {
    expect(deviceQuerySchema.parse({ kind: 'pen' }).kind).toBe('pen');
    expect(deviceQuerySchema.safeParse({ kind: 'other' }).success).toBe(false);
    expect(deviceQuerySchema.safeParse({ limit: 9999 }).success).toBe(false);
  });
});

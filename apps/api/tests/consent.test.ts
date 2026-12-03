import { describe, it, expect } from 'vitest';
import { computeHealthConsentStatus } from '../src/modules/consent/service.js';
import { CONSENT_TYPES } from '../src/db/schema/index.js';

const V = '2026-01-draft';
const at = (iso: string) => new Date(iso);

describe('consenso sanitario: stati', () => {
  it('senza alcuna concessione il consenso non e attivo', () => {
    const s = computeHealthConsentStatus([], V);
    expect(s.granted).toBe(false);
    expect(s.grantedAt).toBeNull();
    expect(s.revokedAt).toBeNull();
    expect(s.requiresRenewal).toBe(false);
  });

  it('con una concessione attiva alla versione corrente risulta attivo e aggiornato', () => {
    const s = computeHealthConsentStatus(
      [{ version: V, acceptedAt: at('2026-01-10T08:00:00Z'), revokedAt: null }],
      V,
    );
    expect(s.granted).toBe(true);
    expect(s.version).toBe(V);
    expect(s.requiresRenewal).toBe(false);
  });

  it('segnala il rinnovo se la versione e superata', () => {
    const s = computeHealthConsentStatus(
      [{ version: '2025-06-draft', acceptedAt: at('2025-06-01T00:00:00Z'), revokedAt: null }],
      V,
    );
    expect(s.granted).toBe(true);
    expect(s.requiresRenewal).toBe(true);
  });

  it('dopo la revoca il consenso non e attivo e conserva la data di revoca', () => {
    const s = computeHealthConsentStatus(
      [
        {
          version: V,
          acceptedAt: at('2026-01-10T08:00:00Z'),
          revokedAt: at('2026-02-01T09:30:00Z'),
        },
      ],
      V,
    );
    expect(s.granted).toBe(false);
    expect(s.revokedAt?.toISOString()).toBe('2026-02-01T09:30:00.000Z');
  });

  it('una nuova concessione dopo la revoca riattiva il consenso (storico conservato)', () => {
    const s = computeHealthConsentStatus(
      [
        { version: V, acceptedAt: at('2026-01-10T08:00:00Z'), revokedAt: at('2026-02-01T09:00:00Z') },
        { version: V, acceptedAt: at('2026-03-01T10:00:00Z'), revokedAt: null },
      ],
      V,
    );
    expect(s.granted).toBe(true);
    expect(s.grantedAt?.toISOString()).toBe('2026-03-01T10:00:00.000Z');
  });
});

describe('consenso sanitario: tipi registrati', () => {
  it('include un tipo dedicato ai dati sanitari, separato da termini e privacy', () => {
    expect(CONSENT_TYPES).toContain('health');
    expect(CONSENT_TYPES).toContain('terms');
    expect(CONSENT_TYPES).toContain('privacy');
  });
});

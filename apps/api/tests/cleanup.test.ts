import { describe, it, expect } from 'vitest';
import { cutoffDate, isUnverifiedAccountExpired } from '../src/services/cleanup/index.js';

const NOW = new Date('2026-12-03T12:00:00.000Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000);

describe('pulizia: calcolo della soglia di retention', () => {
  it('calcola un istante passato coerente con i giorni richiesti', () => {
    expect(cutoffDate(1, NOW).toISOString()).toBe('2026-12-02T12:00:00.000Z');
    expect(cutoffDate(365, NOW).getTime()).toBe(
      NOW.getTime() - 365 * 24 * 60 * 60 * 1000,
    );
  });
});

describe('pulizia: account non verificati', () => {
  it('NON elimina mai un account con email verificata, a prescindere dalla eta', () => {
    expect(
      isUnverifiedAccountExpired(
        { emailVerifiedAt: daysAgo(400), createdAt: daysAgo(400) },
        7,
        NOW,
      ),
    ).toBe(false);
  });

  it('elimina un account mai verificato e piu vecchio della finestra', () => {
    expect(
      isUnverifiedAccountExpired(
        { emailVerifiedAt: null, createdAt: daysAgo(30) },
        7,
        NOW,
      ),
    ).toBe(true);
  });

  it('conserva un account mai verificato ma ancora entro la finestra', () => {
    expect(
      isUnverifiedAccountExpired(
        { emailVerifiedAt: null, createdAt: daysAgo(3) },
        7,
        NOW,
      ),
    ).toBe(false);
  });

  it('rispetta una finestra di retention configurabile', () => {
    const account = { emailVerifiedAt: null, createdAt: daysAgo(10) };
    expect(isUnverifiedAccountExpired(account, 30, NOW)).toBe(false);
    expect(isUnverifiedAccountExpired(account, 7, NOW)).toBe(true);
  });
});

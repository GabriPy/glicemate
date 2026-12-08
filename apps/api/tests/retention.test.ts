import { describe, expect, it } from 'vitest';
import {
  inactivityCutoff,
  isOlderThan,
  lastActivityAt,
} from '../src/services/retention/index.js';

const NOW = new Date('2026-12-08T12:00:00.000Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

function user(overrides: Partial<Parameters<typeof lastActivityAt>[0]> = {}) {
  return {
    id: 'u1',
    email: 'u@example.test',
    locale: 'it',
    createdAt: daysAgo(800),
    lastSeenAt: null,
    lastCaregiverAccessAt: null,
    inactivityPausedAt: null,
    inactivityWarnedAt: null,
    inactivityFinalWarnedAt: null,
    ...overrides,
  };
}

describe('retention account inattivi', () => {
  it('usa la data di creazione se non ci sono accessi', () => {
    expect(lastActivityAt(user({ createdAt: daysAgo(10) })).toISOString()).toBe(
      daysAgo(10).toISOString(),
    );
  });

  it('usa l’accesso più recente tra owner e caregiver', () => {
    expect(
      lastActivityAt(
        user({
          lastSeenAt: daysAgo(30),
          lastCaregiverAccessAt: daysAgo(5),
        }),
      ).toISOString(),
    ).toBe(daysAgo(5).toISOString());
  });

  it('calcola la soglia a 90 giorni', () => {
    expect(inactivityCutoff(90, NOW).toISOString()).toBe(
      daysAgo(90).toISOString(),
    );
  });

  it('riconosce un account oltre la soglia', () => {
    expect(isOlderThan(user({ lastSeenAt: daysAgo(91) }), 90, NOW)).toBe(true);
    expect(isOlderThan(user({ lastSeenAt: daysAgo(89) }), 90, NOW)).toBe(false);
  });
});

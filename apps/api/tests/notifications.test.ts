import { describe, it, expect } from 'vitest';
import { isQuietNow } from '../src/modules/notifications/service.js';
import {
  pushSubscriptionSchema,
  updateNotificationsSchema,
} from '../src/modules/notifications/schemas.js';
import {
  glucoseAlertBody,
  glucoseAlertSubject,
  renderGlucoseAlert,
} from '../src/services/email/index.js';

function utc(hour: number, minute = 0): Date {
  return new Date(Date.UTC(2026, 0, 15, hour, minute));
}

describe('fascia di silenzio', () => {
  it('gestisce una finestra che attraversa la mezzanotte', () => {
    const start = '22:00';
    const end = '07:00';
    expect(isQuietNow(utc(23, 30), start, end, 'UTC')).toBe(true);
    expect(isQuietNow(utc(6, 30), start, end, 'UTC')).toBe(true);
    expect(isQuietNow(utc(7, 0), start, end, 'UTC')).toBe(false);
    expect(isQuietNow(utc(12, 0), start, end, 'UTC')).toBe(false);
    expect(isQuietNow(utc(22, 0), start, end, 'UTC')).toBe(true);
  });

  it('gestisce una finestra nello stesso giorno', () => {
    const start = '08:00';
    const end = '18:00';
    expect(isQuietNow(utc(9), start, end, 'UTC')).toBe(true);
    expect(isQuietNow(utc(19), start, end, 'UTC')).toBe(false);
  });

  it('resta inattiva senza orari configurati', () => {
    expect(isQuietNow(utc(23), null, null, 'UTC')).toBe(false);
  });
});

describe('schemi notifiche', () => {
  it('accetta preferenze valide e rifiuta orari malformati', () => {
    expect(
      updateNotificationsSchema.safeParse({ pushEnabled: true, quietHoursStart: '22:30' })
        .success,
    ).toBe(true);
    expect(
      updateNotificationsSchema.safeParse({ quietHoursStart: '25:00' }).success,
    ).toBe(false);
    expect(
      updateNotificationsSchema.safeParse({ alertCooldownMinutes: 1 }).success,
    ).toBe(false);
  });

  it('valida una sottoscrizione push', () => {
    const ok = pushSubscriptionSchema.safeParse({
      endpoint: 'https://push.example.com/abc',
      keys: { p256dh: 'x', auth: 'y' },
    });
    expect(ok.success).toBe(true);
    expect(pushSubscriptionSchema.safeParse({ endpoint: 'nope', keys: {} }).success).toBe(
      false,
    );
  });
});

describe('avvisi senza dati sanitari', () => {
  const HAS_HEALTH_SUFFIX = /mg\/dl|mmol\/l|unit|insulin|carb/i;

  it('il corpo del push (it/en) non contiene valori clinici ne unita', () => {
    for (const locale of ['it', 'en']) {
      const body = glucoseAlertBody(locale);
      expect(body).not.toMatch(/\d/); // nessuna cifra = nessun valore
      expect(body).not.toMatch(HAS_HEALTH_SUFFIX);
    }
  });

  it('l email di avviso non contiene valori glicemici nel corpo', () => {
    for (const locale of ['it', 'en']) {
      const rendered = renderGlucoseAlert(locale, 'https://glicemate.local/');
      expect(rendered.text).not.toMatch(HAS_HEALTH_SUFFIX);
      expect(rendered.html).not.toMatch(HAS_HEALTH_SUFFIX);
      expect(glucoseAlertSubject(locale)).not.toMatch(HAS_HEALTH_SUFFIX);
    }
  });

  it('invita ad aprire l app per i dettagli (testo generico)', () => {
    expect(glucoseAlertBody('it').toLowerCase()).toContain('fuori range');
    expect(glucoseAlertBody('en').toLowerCase()).toContain('out of range');
  });
});

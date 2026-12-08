import { describe, expect, it } from 'vitest';
import { securityReportSchema } from '../src/modules/security/schemas.js';

const valid = {
  email: 'reporter@example.com',
  category: 'ssrf' as const,
  subject: 'Provider URL accepts private hosts',
  description: 'The provider URL can reach an internal address when a connection is saved.',
  affectedUrl: 'https://glicemate.it/settings',
  privacyAccepted: true as const,
};

describe('security report: validazione', () => {
  it('accetta una segnalazione completa', () => {
    expect(securityReportSchema.parse(valid).category).toBe('ssrf');
  });

  it('richiede il consenso privacy', () => {
    expect(() => securityReportSchema.parse({ ...valid, privacyAccepted: false })).toThrow();
  });

  it('richiede una descrizione sufficiente', () => {
    expect(() => securityReportSchema.parse({ ...valid, description: 'breve' })).toThrow();
  });

  it('rifiuta URL non validi', () => {
    expect(() => securityReportSchema.parse({ ...valid, affectedUrl: 'not-a-url' })).toThrow();
  });
});

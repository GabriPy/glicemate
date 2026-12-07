import type { FastifyInstance } from 'fastify';
import {
  acceptLegalConsents,
  getConsentStatus,
  grantHealthConsent,
  revokeHealthConsent,
} from './service.js';

export async function consentRoutes(app: FastifyInstance): Promise<void> {
  const auth = { preHandler: app.requireAuth };

  // Stato del consenso sanitario + storico di concessioni e revoche.
  app.get('/consent', auth, async (request) => {
    return getConsentStatus(request.currentUser!.id);
  });

  // Accettazione delle nuove versioni di Termini e Privacy.
  app.post(
    '/consent/legal',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 10, timeWindow: '1 hour' } },
    },
    async (request) => {
      const legal = await acceptLegalConsents(
        request.currentUser!.id,
        request.ip,
      );
      return { legal };
    },
  );

  // Nuova concessione esplicita del consenso sanitario (dopo una revoca).
  app.post('/consent/health', { preHandler: app.requireOwner }, async (request) => {
    const health = await grantHealthConsent(request.currentUser!.id, request.ip);
    return { health };
  });

  // Revoca del consenso sanitario (lo storico viene conservato).
  app.delete('/consent/health', { preHandler: app.requireOwner }, async (request) => {
    const health = await revokeHealthConsent(request.currentUser!.id, request.ip);
    return { health };
  });
}

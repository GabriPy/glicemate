import type { FastifyInstance } from 'fastify';
import { getConsentStatus, grantHealthConsent, revokeHealthConsent } from './service.js';

export async function consentRoutes(app: FastifyInstance): Promise<void> {
  const auth = { preHandler: app.requireAuth };

  // Stato del consenso sanitario + storico di concessioni e revoche.
  app.get('/consent', auth, async (request) => {
    return getConsentStatus(request.currentUser!.id);
  });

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

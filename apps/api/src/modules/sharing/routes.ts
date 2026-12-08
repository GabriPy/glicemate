import type { FastifyInstance } from 'fastify';
import { logAudit } from '../../lib/audit.js';
import { AppError, ErrorCode } from '../../lib/errors.js';
import { touchUserActivity } from '../auth/activity.js';
import { acceptInviteSchema, inviteCaregiverSchema, invitePreviewQuerySchema } from './schemas.js';
import {
  acceptInvite,
  getInviteForRegistration,
  getSharedOverview,
  hasCaregiverAccess,
  inviteCaregiver,
  listAccessLog,
  listIncoming,
  leaveShare,
  listOutgoing,
  revokeShare,
  streamUserExport,
} from './service.js';

export async function sharingRoutes(app: FastifyInstance): Promise<void> {
  const auth = { preHandler: app.requireAuth };

  // Anteprima pubblica di un invito (token come segreto).
  app.get(
    '/sharing/invite',
    { config: { rateLimit: { max: 30, timeWindow: '15 minutes' } } },
    async (request) => {
      const { token } = invitePreviewQuerySchema.parse(request.query);
      const invite = await getInviteForRegistration(token);
      return { invite };
    },
  );

  // Condivisioni create dall'utente (verso i caregiver).
  app.get('/sharing/outgoing', auth, async (request) => {
    const shares = await listOutgoing(request.currentUser!.id);
    return { shares };
  });

  // Condivisioni ricevute (dove l'utente e' caregiver).
  app.get('/sharing/incoming', auth, async (request) => {
    const shares = await listIncoming(request.currentUser!.id);
    return { shares };
  });

  // Invita un caregiver via email (accesso in sola lettura).
  app.post(
    '/sharing/invite',
    {
      preHandler: app.requireOwner,
      config: { rateLimit: { max: 20, timeWindow: '1 hour' } },
    },
    async (request) => {
      const userId = request.currentUser!.id;
      const body = inviteCaregiverSchema.parse(request.body);
      const share = await inviteCaregiver(userId, body.email);
      await logAudit({
        actorUserId: userId,
        action: 'sharing.invite',
        resource: 'caregiver_share',
        resourceId: share.id,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
      });
      return { share };
    },
  );

  // Revoca una condivisione.
  app.delete('/sharing/outgoing/:id', { preHandler: app.requireOwner }, async (request) => {
    const userId = request.currentUser!.id;
    const { id } = request.params as { id: string };
    await revokeShare(userId, id);
    await logAudit({
      actorUserId: userId,
      action: 'sharing.revoke',
      resource: 'caregiver_share',
      resourceId: id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    return { ok: true };
  });

  // Accetta un invito (l'utente autenticato diventa caregiver).
  app.post('/sharing/accept', auth, async (request) => {
    const userId = request.currentUser!.id;
    const body = acceptInviteSchema.parse(request.body);
    const { ownerUserId } = await acceptInvite(body.token, userId);
    await logAudit({
      actorUserId: userId,
      action: 'sharing.accept',
      resource: 'caregiver_share',
      resourceId: ownerUserId,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    return { ownerUserId };
  });

  // Il caregiver rinuncia a una condivisione ricevuta.
  app.delete('/sharing/incoming/:id', auth, async (request) => {
    const caregiverId = request.currentUser!.id;
    const { id } = request.params as { id: string };
    await leaveShare(caregiverId, id);
    await logAudit({
      actorUserId: caregiverId,
      action: 'sharing.leave',
      resource: 'caregiver_share',
      resourceId: id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    return { ok: true };
  });

  // Ultimi accessi ai propri dati da parte dei caregiver.
  app.get('/sharing/access-log', { preHandler: app.requireOwner }, async (request) => {
    return { entries: await listAccessLog(request.currentUser!.id) };
  });

  // Anteprima in sola lettura dei dati del proprietario.
  app.get('/sharing/view/:ownerId', auth, async (request) => {
    const caregiverId = request.currentUser!.id;
    const { ownerId } = request.params as { ownerId: string };
    const allowed = await hasCaregiverAccess(caregiverId, ownerId);
    if (!allowed) throw new AppError(ErrorCode.FORBIDDEN);
    // L'accesso del caregiver è attività reale per l'owner: evita che un
    // account seguito attivamente venga considerato abbandonato.
    await touchUserActivity(ownerId, { caregiver: true });
    await logAudit({
      actorUserId: caregiverId,
      targetUserId: ownerId,
      action: 'sharing.view',
      resource: 'user',
      resourceId: ownerId,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    const overview = await getSharedOverview(ownerId);
    return { overview };
  });

  // Esportazione completa dei propri dati (portabilita').
  app.get(
    '/export',
    {
      preHandler: app.requireAuth,
      config: { rateLimit: { max: 3, timeWindow: '1 hour' } },
    },
    async (request, reply) => {
      const userId = request.currentUser!.id;
      await logAudit({
        actorUserId: userId,
        action: 'data.export',
        resource: 'user',
        resourceId: userId,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
      });

      const date = new Date().toISOString().slice(0, 10);
      reply.hijack();
      reply.raw.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="glicemate-export-${date}.json"`,
        'Cache-Control': 'no-store',
        'X-Export-Schema': '2',
      });

      try {
        await streamUserExport(userId, async (chunk) => {
          if (!reply.raw.write(chunk)) {
            await new Promise<void>((resolve) => reply.raw.once('drain', resolve));
          }
        });
        reply.raw.end();
      } catch (err) {
        request.log.error({ err }, 'Export streaming fallito');
        reply.raw.destroy();
      }
      return reply;
    },
  );
}

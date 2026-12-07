import type { FastifyInstance } from 'fastify';
import { logAudit } from '../../lib/audit.js';
import {
  createDeviceSchema,
  deviceQuerySchema,
  updateDeviceSchema,
} from './schemas.js';
import {
  createDevice,
  deleteDevice,
  getDeviceDefaults,
  listDevices,
  updateDevice,
} from './service.js';

export async function devicesRoutes(app: FastifyInstance): Promise<void> {
  // Dispositivi e dati correlati appartengono al proprietario.
  app.addHook('preHandler', app.requireOwner);
  const auth = { preHandler: app.requireAuth };

  // Elenco dispositivi (con stato derivato) + durate di default dell'utente.
  app.get('/devices', auth, async (request) => {
    const userId = request.currentUser!.id;
    const query = deviceQuerySchema.parse(request.query);
    const [items, defaults] = await Promise.all([
      listDevices(userId, query),
      getDeviceDefaults(userId),
    ]);
    return { devices: items, defaults };
  });

  // Registra un nuovo dispositivo (durata di default se non specificata).
  app.post('/devices', auth, async (request) => {
    const userId = request.currentUser!.id;
    const body = createDeviceSchema.parse(request.body);

    let durationDays = body.durationDays;
    if (durationDays === undefined) {
      const defaults = await getDeviceDefaults(userId);
      durationDays = defaults[body.kind];
    }

    const device = await createDevice(userId, {
      kind: body.kind,
      ...(body.label ? { label: body.label } : {}),
      startedAt: new Date(body.startedAt),
      durationDays,
      ...(body.note ? { note: body.note } : {}),
    });

    await logAudit({
      actorUserId: userId,
      action: 'device.create',
      resource: 'device',
      resourceId: device.id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    return { device };
  });

  // Aggiorna un dispositivo (incluso l'azzeramento di endedAt).
  app.patch('/devices/:id', auth, async (request) => {
    const userId = request.currentUser!.id;
    const { id } = request.params as { id: string };
    const body = updateDeviceSchema.parse(request.body);

    const device = await updateDevice(userId, id, {
      ...(body.kind !== undefined ? { kind: body.kind } : {}),
      ...(body.label !== undefined ? { label: body.label } : {}),
      ...(body.startedAt !== undefined ? { startedAt: new Date(body.startedAt) } : {}),
      ...(body.durationDays !== undefined ? { durationDays: body.durationDays } : {}),
      ...(body.endedAt !== undefined
        ? { endedAt: body.endedAt ? new Date(body.endedAt) : null }
        : {}),
      ...(body.note !== undefined ? { note: body.note } : {}),
    });
    return { device };
  });

  // Segna il dispositivo come terminato/rimosso (adesso).
  app.post('/devices/:id/end', auth, async (request) => {
    const userId = request.currentUser!.id;
    const { id } = request.params as { id: string };
    const device = await updateDevice(userId, id, { endedAt: new Date() });
    await logAudit({
      actorUserId: userId,
      action: 'device.end',
      resource: 'device',
      resourceId: id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    return { device };
  });

  app.delete('/devices/:id', auth, async (request) => {
    const { id } = request.params as { id: string };
    await deleteDevice(request.currentUser!.id, id);
    return { ok: true };
  });
}

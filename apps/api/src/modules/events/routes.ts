import type { FastifyInstance } from 'fastify';
import { logAudit } from '../../lib/audit.js';
import { ensureHealthConsent } from '../consent/service.js';
import {
  createCarbSchema,
  createInsulinSchema,
  createNoteSchema,
  rangeQuerySchema,
  updateCarbSchema,
  updateInsulinSchema,
  updateNoteSchema,
} from './schemas.js';
import {
  createCarbs,
  createInsulin,
  createNote,
  deleteCarbs,
  deleteInsulin,
  deleteNote,
  getTimeline,
  listCarbs,
  listInsulin,
  listNotes,
  updateCarbs,
  updateInsulin,
  updateNote,
  type Range,
} from './service.js';

function toRange(query: {
  from?: string;
  to?: string;
  limit: number;
}): Range {
  return {
    ...(query.from ? { from: new Date(query.from) } : {}),
    ...(query.to ? { to: new Date(query.to) } : {}),
    limit: query.limit,
  };
}

export async function eventsRoutes(app: FastifyInstance): Promise<void> {
  // Gli eventi sanitari sono scrivibili e leggibili solo da un account owner:
  // il caregiver accede esclusivamente a /sharing/view.
  app.addHook('preHandler', app.requireOwner);
  const auth = { preHandler: app.requireAuth };

  // --- Insulina -------------------------------------------------------------

  app.get('/events/insulin', auth, async (request) => {
    const query = rangeQuerySchema.parse(request.query);
    const doses = await listInsulin(request.currentUser!.id, toRange(query));
    return { doses };
  });

  app.post('/events/insulin', auth, async (request) => {
    const userId = request.currentUser!.id;
    await ensureHealthConsent(userId);
    const body = createInsulinSchema.parse(request.body);
    const dose = await createInsulin(userId, {
      units: body.units,
      kind: body.kind,
      ...(body.note ? { note: body.note } : {}),
      takenAt: new Date(body.takenAt),
    });
    await logAudit({
      actorUserId: userId,
      action: 'event.insulin.create',
      resource: 'insulin_dose',
      resourceId: dose.id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    return { dose };
  });

  app.patch('/events/insulin/:id', auth, async (request) => {
    const userId = request.currentUser!.id;
    await ensureHealthConsent(userId);
    const { id } = request.params as { id: string };
    const body = updateInsulinSchema.parse(request.body);
    const dose = await updateInsulin(userId, id, {
      ...(body.units !== undefined ? { units: body.units } : {}),
      ...(body.kind !== undefined ? { kind: body.kind } : {}),
      ...(body.note !== undefined ? { note: body.note } : {}),
      ...(body.takenAt !== undefined ? { takenAt: new Date(body.takenAt) } : {}),
    });
    return { dose };
  });

  app.delete('/events/insulin/:id', auth, async (request) => {
    const { id } = request.params as { id: string };
    await deleteInsulin(request.currentUser!.id, id);
    return { ok: true };
  });

  // --- Carboidrati ----------------------------------------------------------

  app.get('/events/carbs', auth, async (request) => {
    const query = rangeQuerySchema.parse(request.query);
    const entries = await listCarbs(request.currentUser!.id, toRange(query));
    return { entries };
  });

  app.post('/events/carbs', auth, async (request) => {
    const userId = request.currentUser!.id;
    await ensureHealthConsent(userId);
    const body = createCarbSchema.parse(request.body);
    const entry = await createCarbs(userId, {
      grams: body.grams,
      ...(body.note ? { note: body.note } : {}),
      takenAt: new Date(body.takenAt),
    });
    await logAudit({
      actorUserId: userId,
      action: 'event.carbs.create',
      resource: 'carb_entry',
      resourceId: entry.id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    return { entry };
  });

  app.patch('/events/carbs/:id', auth, async (request) => {
    const userId = request.currentUser!.id;
    await ensureHealthConsent(userId);
    const { id } = request.params as { id: string };
    const body = updateCarbSchema.parse(request.body);
    const entry = await updateCarbs(userId, id, {
      ...(body.grams !== undefined ? { grams: body.grams } : {}),
      ...(body.note !== undefined ? { note: body.note } : {}),
      ...(body.takenAt !== undefined ? { takenAt: new Date(body.takenAt) } : {}),
    });
    return { entry };
  });

  app.delete('/events/carbs/:id', auth, async (request) => {
    const { id } = request.params as { id: string };
    await deleteCarbs(request.currentUser!.id, id);
    return { ok: true };
  });

  // --- Note -----------------------------------------------------------------

  app.get('/events/notes', auth, async (request) => {
    const query = rangeQuerySchema.parse(request.query);
    const notes = await listNotes(request.currentUser!.id, toRange(query));
    return { notes };
  });

  app.post('/events/notes', auth, async (request) => {
    const userId = request.currentUser!.id;
    await ensureHealthConsent(userId);
    const body = createNoteSchema.parse(request.body);
    const note = await createNote(userId, {
      text: body.text,
      takenAt: new Date(body.takenAt),
    });
    await logAudit({
      actorUserId: userId,
      action: 'event.note.create',
      resource: 'note',
      resourceId: note.id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    return { note };
  });

  app.patch('/events/notes/:id', auth, async (request) => {
    const userId = request.currentUser!.id;
    await ensureHealthConsent(userId);
    const { id } = request.params as { id: string };
    const body = updateNoteSchema.parse(request.body);
    const note = await updateNote(userId, id, {
      ...(body.text !== undefined ? { text: body.text } : {}),
      ...(body.takenAt !== undefined ? { takenAt: new Date(body.takenAt) } : {}),
    });
    return { note };
  });

  app.delete('/events/notes/:id', auth, async (request) => {
    const { id } = request.params as { id: string };
    await deleteNote(request.currentUser!.id, id);
    return { ok: true };
  });

  // --- Timeline combinata ---------------------------------------------------

  app.get('/events/timeline', auth, async (request) => {
    const query = rangeQuerySchema.parse(request.query);
    const items = await getTimeline(request.currentUser!.id, toRange(query));
    return { items };
  });
}

import crypto from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  and,
  count,
  eq,
  gt,
  ilike,
  inArray,
  isNull,
  or,
  sql,
} from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.js';
import {
  carbEntries,
  caregiverShares,
  devices,
  glucoseReadings,
  insulinDoses,
  notes,
  sessions,
  users,
} from '../../db/schema/index.js';
import { config } from '../../config/index.js';
import { AppError, ErrorCode } from '../../lib/errors.js';
import { logAudit } from '../../lib/audit.js';
import { revokeAllUserSessions } from '../auth/session.js';

const querySchema = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['all', 'owner', 'caregiver']).default('all'),
  sort: z
    .enum(['newest', 'oldest', 'lastSeen', 'email'])
    .default('newest'),
  pageSize: z.coerce.number().int().min(10).max(100).default(50),
  page: z.coerce.number().int().min(1).default(1),
});

const suspendSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

const deleteSchema = z.object({
  confirmEmail: z.string().trim().email().max(255),
});

const idSchema = z.string().uuid();

function hasAdminToken(request: FastifyRequest): boolean {
  const expected = config.ADMIN_API_TOKEN;
  if (!expected) return false;
  const raw = request.headers['x-admin-token'];
  const provided = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : null;
  if (!provided) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function adminEmail(request: FastifyRequest): string | undefined {
  const raw = request.headers['cf-access-authenticated-user-email'];
  return typeof raw === 'string' && raw.includes('@') ? raw.slice(0, 255) : undefined;
}

function auditMeta(request: FastifyRequest, extra: Record<string, unknown> = {}) {
  return {
    ...extra,
    adminEmail: adminEmail(request),
    ipAddress: request.ip,
    userAgent: request.headers['user-agent']?.slice(0, 255) ?? null,
  };
}

function countMap(rows: { userId: string | null; value: number }[]): Map<string, number> {
  return new Map(
    rows
      .filter((row): row is { userId: string; value: number } => row.userId !== null)
      .map((row) => [row.userId, Number(row.value)]),
  );
}

/**
 * Dashboard admin separata. Non usa la sessione utente: il reverse proxy
 * dell'admin inietta X-Admin-Token e Cloudflare Access autentica il dominio.
 * Il token non arriva mai al browser.
 */
export async function adminRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    '/admin/users',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request) => {
    if (!hasAdminToken(request)) throw new AppError(ErrorCode.NOT_FOUND);

    const query = querySchema.parse(request.query);
    const conditions = [isNull(users.deletedAt)];
    if (query.role !== 'all') conditions.push(eq(users.role, query.role));
    if (query.q) {
      const term = `%${query.q}%`;
      conditions.push(
        or(
          ilike(users.email, term),
          ilike(users.username, term),
          ilike(users.displayName, term),
        )!,
      );
    }
    const where = and(...conditions);

    const orderBy =
      query.sort === 'oldest'
        ? sql`${users.createdAt} asc`
        : query.sort === 'lastSeen'
          ? sql`${users.lastSeenAt} desc nulls last`
          : query.sort === 'email'
            ? sql`lower(${users.email}) asc`
            : sql`${users.createdAt} desc`;

    const [totalRows, statsRows, pageRows] = await Promise.all([
      db.select({ value: count() }).from(users).where(where),
      db
        .select({
          total: count(),
          owners: sql<number>`count(*) filter (where ${users.role} = 'owner')`,
          caregivers: sql<number>`count(*) filter (where ${users.role} = 'caregiver')`,
          suspended: sql<number>`count(*) filter (where ${users.suspendedAt} is not null)`,
          unverified: sql<number>`count(*) filter (where ${users.emailVerifiedAt} is null)`,
        })
        .from(users)
        .where(isNull(users.deletedAt)),
      db
        .select({
          id: users.id,
          email: users.email,
          username: users.username,
          displayName: users.displayName,
          role: users.role,
          emailVerifiedAt: users.emailVerifiedAt,
          createdAt: users.createdAt,
          lastSeenAt: users.lastSeenAt,
          lastCaregiverAccessAt: users.lastCaregiverAccessAt,
          inactivityPausedAt: users.inactivityPausedAt,
          inactivityWarnedAt: users.inactivityWarnedAt,
          inactivityFinalWarnedAt: users.inactivityFinalWarnedAt,
          totpEnabled: users.totpEnabled,
          suspendedAt: users.suspendedAt,
          suspendedReason: users.suspendedReason,
          failedLoginAttempts: users.failedLoginAttempts,
          lockedUntil: users.lockedUntil,
        })
        .from(users)
        .where(where)
        .orderBy(orderBy)
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
    ]);

    const ids = pageRows.map((row) => row.id);
    const empty = new Map<string, number>();
    let readings = empty;
    let insulin = empty;
    let carbs = empty;
    let noteRows = empty;
    let deviceRows = empty;
    let outgoing = empty;
    let incoming = empty;
    let activeSessions = empty;

    if (ids.length) {
      const [r, i, c, n, d, o, inc, s] = await Promise.all([
        db
          .select({ userId: glucoseReadings.userId, value: count() })
          .from(glucoseReadings)
          .where(inArray(glucoseReadings.userId, ids))
          .groupBy(glucoseReadings.userId),
        db
          .select({ userId: insulinDoses.userId, value: count() })
          .from(insulinDoses)
          .where(inArray(insulinDoses.userId, ids))
          .groupBy(insulinDoses.userId),
        db
          .select({ userId: carbEntries.userId, value: count() })
          .from(carbEntries)
          .where(inArray(carbEntries.userId, ids))
          .groupBy(carbEntries.userId),
        db
          .select({ userId: notes.userId, value: count() })
          .from(notes)
          .where(inArray(notes.userId, ids))
          .groupBy(notes.userId),
        db
          .select({ userId: devices.userId, value: count() })
          .from(devices)
          .where(inArray(devices.userId, ids))
          .groupBy(devices.userId),
        db
          .select({ userId: caregiverShares.ownerUserId, value: count() })
          .from(caregiverShares)
          .where(inArray(caregiverShares.ownerUserId, ids))
          .groupBy(caregiverShares.ownerUserId),
        db
          .select({ userId: caregiverShares.caregiverUserId, value: count() })
          .from(caregiverShares)
          .where(inArray(caregiverShares.caregiverUserId, ids))
          .groupBy(caregiverShares.caregiverUserId),
        db
          .select({ userId: sessions.userId, value: count() })
          .from(sessions)
          .where(
            and(
              inArray(sessions.userId, ids),
              isNull(sessions.revokedAt),
              gt(sessions.expiresAt, new Date()),
            ),
          )
          .groupBy(sessions.userId),
      ]);
      readings = countMap(r);
      insulin = countMap(i);
      carbs = countMap(c);
      noteRows = countMap(n);
      deviceRows = countMap(d);
      outgoing = countMap(o);
      incoming = countMap(inc);
      activeSessions = countMap(s);
    }

    return {
      total: Number(totalRows[0]?.value ?? 0),
      page: query.page,
      pageSize: query.pageSize,
      stats: {
        total: Number(statsRows[0]?.total ?? 0),
        owners: Number(statsRows[0]?.owners ?? 0),
        caregivers: Number(statsRows[0]?.caregivers ?? 0),
        suspended: Number(statsRows[0]?.suspended ?? 0),
        unverified: Number(statsRows[0]?.unverified ?? 0),
      },
      items: pageRows.map((row) => ({
        ...row,
        readingsCount: readings.get(row.id) ?? 0,
        eventsCount:
          (insulin.get(row.id) ?? 0) +
          (carbs.get(row.id) ?? 0) +
          (noteRows.get(row.id) ?? 0),
        devicesCount: deviceRows.get(row.id) ?? 0,
        outgoingSharesCount: outgoing.get(row.id) ?? 0,
        incomingSharesCount: incoming.get(row.id) ?? 0,
        activeSessionsCount: activeSessions.get(row.id) ?? 0,
      })),
    };
  });

  app.post(
    '/admin/users/:id/suspend',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request) => {
      if (!hasAdminToken(request)) throw new AppError(ErrorCode.NOT_FOUND);
      const id = idSchema.parse((request.params as { id: string }).id);
      const body = suspendSchema.parse(request.body);
      const rows = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
      if (!rows[0]) throw new AppError(ErrorCode.NOT_FOUND);

      await db
        .update(users)
        .set({
          suspendedAt: new Date(),
          suspendedReason: body.reason,
          updatedAt: new Date(),
        })
        .where(eq(users.id, id));
      await revokeAllUserSessions(id);
      await logAudit({
        targetUserId: id,
        action: 'admin.user.suspended',
        resource: 'user',
        resourceId: id,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
        metadata: auditMeta(request, { reason: body.reason }),
      });
      return { ok: true };
    },
  );

  app.delete(
    '/admin/users/:id/suspend',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request) => {
      if (!hasAdminToken(request)) throw new AppError(ErrorCode.NOT_FOUND);
      const id = idSchema.parse((request.params as { id: string }).id);
      const rows = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
      if (!rows[0]) throw new AppError(ErrorCode.NOT_FOUND);

      await db
        .update(users)
        .set({
          suspendedAt: null,
          suspendedReason: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, id));
      await logAudit({
        targetUserId: id,
        action: 'admin.user.restored',
        resource: 'user',
        resourceId: id,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
        metadata: auditMeta(request),
      });
      return { ok: true };
    },
  );

  app.delete(
    '/admin/users/:id',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request) => {
      if (!hasAdminToken(request)) throw new AppError(ErrorCode.NOT_FOUND);
      const id = idSchema.parse((request.params as { id: string }).id);
      const body = deleteSchema.parse(request.body);
      const rows = await db
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
      const user = rows[0];
      if (!user) throw new AppError(ErrorCode.NOT_FOUND);
      if (user.email.toLowerCase() !== body.confirmEmail.toLowerCase()) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, {
          confirmEmail: 'EMAIL_MISMATCH',
        });
      }

      await logAudit({
        targetUserId: id,
        action: 'admin.user.deleted',
        resource: 'user',
        resourceId: id,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
        metadata: auditMeta(request, { email: user.email }),
      });
      await db.delete(users).where(eq(users.id, id));
      return { ok: true };
    },
  );
}

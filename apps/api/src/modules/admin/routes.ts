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

const PAGE_SIZE = 50;

const querySchema = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['all', 'owner', 'caregiver']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
});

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

    const [totalRows, pageRows] = await Promise.all([
      db.select({ value: count() }).from(users).where(where),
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
          failedLoginAttempts: users.failedLoginAttempts,
          lockedUntil: users.lockedUntil,
        })
        .from(users)
        .where(where)
        .orderBy(sql`${users.createdAt} desc`)
        .limit(PAGE_SIZE)
        .offset((query.page - 1) * PAGE_SIZE),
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
      pageSize: PAGE_SIZE,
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
}

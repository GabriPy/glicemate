import { and, eq, ne } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db } from '../../db/index.js';
import {
  caregiverShares,
  devices,
  users,
  userSettings,
  DEFAULT_GLUCOSE_RANGES,
} from '../../db/schema/index.js';
import { updateSettingsSchema } from './schemas.js';
import { AppError, ErrorCode } from '../../lib/errors.js';

async function getOrCreateSettings(userId: string) {
  const rows = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  if (rows[0]) return rows[0];

  const created = await db
    .insert(userSettings)
    .values({ userId })
    .returning();
  return created[0]!;
}

async function getSetupState(userId: string) {
  const settings = await getOrCreateSettings(userId);
  const [shareRows, deviceRows] = await Promise.all([
    db
      .select({ id: caregiverShares.id })
      .from(caregiverShares)
      .where(
        and(
          eq(caregiverShares.ownerUserId, userId),
          ne(caregiverShares.status, 'revoked'),
        ),
      )
      .limit(1),
    db
      .select({ id: devices.id })
      .from(devices)
      .where(eq(devices.userId, userId))
      .limit(1),
  ]);

  const steps = {
    ranges:
      JSON.stringify(settings.glucoseRanges) !==
      JSON.stringify(DEFAULT_GLUCOSE_RANGES),
    caregiver: shareRows.length > 0,
    device: deviceRows.length > 0,
  };
  const completedCount = Object.values(steps).filter(Boolean).length;

  return {
    dismissedAt: settings.setupDismissedAt,
    steps,
    completedCount,
    total: 3,
    completed: completedCount === 3,
  };
}

export async function settingsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/settings', { preHandler: app.requireAuth }, async (request) => {
    const settings = await getOrCreateSettings(request.currentUser!.id);
    return { settings };
  });

  app.get(
    '/settings/setup',
    { preHandler: app.requireOwner },
    async (request) => getSetupState(request.currentUser!.id),
  );

  app.post(
    '/settings/setup/dismiss',
    { preHandler: app.requireOwner },
    async (request) => {
      const userId = request.currentUser!.id;
      await getOrCreateSettings(userId);
      await db
        .update(userSettings)
        .set({ setupDismissedAt: new Date(), updatedAt: new Date() })
        .where(eq(userSettings.userId, userId));
      return getSetupState(userId);
    },
  );

  app.post(
    '/settings/setup/reset',
    { preHandler: app.requireOwner },
    async (request) => {
      const userId = request.currentUser!.id;
      await getOrCreateSettings(userId);
      await db
        .update(userSettings)
        .set({ setupDismissedAt: null, updatedAt: new Date() })
        .where(eq(userSettings.userId, userId));
      return getSetupState(userId);
    },
  );

  app.patch('/settings', { preHandler: app.requireAuth }, async (request) => {
    const userId = request.currentUser!.id;
    const body = updateSettingsSchema.parse(request.body);

    await getOrCreateSettings(userId);

    if (body.locale || body.timezone) {
      await db
        .update(users)
        .set({
          ...(body.locale ? { locale: body.locale } : {}),
          ...(body.timezone ? { timezone: body.timezone } : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));
    }

    const updated = await db
      .update(userSettings)
      .set({
        ...(body.locale ? { locale: body.locale } : {}),
        ...(body.timezone ? { timezone: body.timezone } : {}),
        ...(body.glucoseUnit ? { glucoseUnit: body.glucoseUnit } : {}),
        ...(body.theme ? { theme: body.theme } : {}),
        ...(body.glucoseRanges ? { glucoseRanges: body.glucoseRanges } : {}),
        ...(body.sensorWearDaysDefault !== undefined
          ? { sensorWearDaysDefault: body.sensorWearDaysDefault }
          : {}),
        ...(body.penOpenShelfLifeDaysDefault !== undefined
          ? { penOpenShelfLifeDaysDefault: body.penOpenShelfLifeDaysDefault }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(userSettings.userId, userId))
      .returning();

    if (!updated[0]) throw new AppError(ErrorCode.NOT_FOUND);
    return { settings: updated[0] };
  });

  app.post(
    '/settings/ranges/reset',
    { preHandler: app.requireAuth },
    async (request) => {
      const userId = request.currentUser!.id;
      await getOrCreateSettings(userId);
      const updated = await db
        .update(userSettings)
        .set({ glucoseRanges: DEFAULT_GLUCOSE_RANGES, updatedAt: new Date() })
        .where(eq(userSettings.userId, userId))
        .returning();
      return { settings: updated[0] };
    },
  );
}

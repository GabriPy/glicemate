import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db } from '../../db/index.js';
import { users, userSettings, DEFAULT_GLUCOSE_RANGES } from '../../db/schema/index.js';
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

export async function settingsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/settings', { preHandler: app.requireAuth }, async (request) => {
    const settings = await getOrCreateSettings(request.currentUser!.id);
    return { settings };
  });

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

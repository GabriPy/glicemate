import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { devices, userSettings } from '../../db/schema/index.js';
import { AppError, ErrorCode } from '../../lib/errors.js';
import { decryptField, encryptField } from '../../lib/field-crypto.js';

export type DeviceKind = 'sensor' | 'pen';
export type DeviceStatus = 'active' | 'expiring' | 'expired' | 'ended';

/** Giorni entro cui un dispositivo e' considerato "in scadenza". */
const EXPIRING_THRESHOLD_DAYS = 2;

export interface DeviceRow {
  id: string;
  kind: string;
  label: string | null;
  startedAt: Date;
  durationDays: number;
  endedAt: Date | null;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DeviceWithStatus extends DeviceRow {
  expiresAt: Date;
  daysLeft: number;
  status: DeviceStatus;
}

export const DEFAULT_DEVICE_DURATION: Record<DeviceKind, number> = {
  sensor: 14,
  pen: 28,
};

function withStatus(row: DeviceRow, now: Date): DeviceWithStatus {
  const expiresAt = new Date(
    row.startedAt.getTime() + row.durationDays * 24 * 60 * 60 * 1000,
  );
  const daysLeft = Math.ceil(
    (expiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000),
  );

  let status: DeviceStatus;
  if (row.endedAt) status = 'ended';
  else if (daysLeft <= 0) status = 'expired';
  else if (daysLeft <= EXPIRING_THRESHOLD_DAYS) status = 'expiring';
  else status = 'active';

  return { ...row, expiresAt, daysLeft, status };
}

/** Durate di default per l'utente (fallback ai valori clinici standard). */
export async function getDeviceDefaults(
  userId: string,
): Promise<Record<DeviceKind, number>> {
  const rows = await db
    .select({
      sensor: userSettings.sensorWearDaysDefault,
      pen: userSettings.penOpenShelfLifeDaysDefault,
    })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);

  return {
    sensor: rows[0]?.sensor ?? DEFAULT_DEVICE_DURATION.sensor,
    pen: rows[0]?.pen ?? DEFAULT_DEVICE_DURATION.pen,
  };
}

export async function listDevices(
  userId: string,
  opts: { kind?: DeviceKind; activeOnly?: boolean; limit: number },
): Promise<DeviceWithStatus[]> {
  const conditions = [eq(devices.userId, userId)];
  if (opts.kind) conditions.push(eq(devices.kind, opts.kind));
  if (opts.activeOnly) conditions.push(isNull(devices.endedAt));

  const rows = await db
    .select()
    .from(devices)
    .where(and(...conditions))
    .orderBy(desc(devices.startedAt))
    .limit(opts.limit);

  const now = new Date();
  return rows.map((row) => withStatus({ ...row, note: decryptField(row.note) }, now));
}

export async function createDevice(
  userId: string,
  data: {
    kind: DeviceKind;
    label?: string;
    startedAt: Date;
    durationDays: number;
    note?: string;
  },
): Promise<DeviceWithStatus> {
  const [row] = await db
    .insert(devices)
    .values({
      userId,
      kind: data.kind,
      label: data.label ?? null,
      startedAt: data.startedAt,
      durationDays: data.durationDays,
      note: encryptField(data.note ?? null),
    })
    .returning();
  return withStatus({ ...row!, note: decryptField(row!.note) }, new Date());
}

export async function updateDevice(
  userId: string,
  id: string,
  data: {
    kind?: DeviceKind;
    label?: string | null;
    startedAt?: Date;
    durationDays?: number;
    endedAt?: Date | null;
    note?: string | null;
  },
): Promise<DeviceWithStatus> {
  const [row] = await db
    .update(devices)
    .set({
      ...(data.kind !== undefined ? { kind: data.kind } : {}),
      ...(data.label !== undefined ? { label: data.label } : {}),
      ...(data.startedAt !== undefined ? { startedAt: data.startedAt } : {}),
      ...(data.durationDays !== undefined ? { durationDays: data.durationDays } : {}),
      ...(data.endedAt !== undefined ? { endedAt: data.endedAt } : {}),
      ...(data.note !== undefined ? { note: encryptField(data.note) } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(devices.id, id), eq(devices.userId, userId)))
    .returning();
  if (!row) throw new AppError(ErrorCode.NOT_FOUND);
  return withStatus({ ...row, note: decryptField(row.note) }, new Date());
}

export async function deleteDevice(userId: string, id: string): Promise<void> {
  const rows = await db
    .delete(devices)
    .where(and(eq(devices.id, id), eq(devices.userId, userId)))
    .returning({ id: devices.id });
  if (!rows[0]) throw new AppError(ErrorCode.NOT_FOUND);
}

import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  carbEntries,
  insulinDoses,
  notes,
} from '../../db/schema/index.js';
import { AppError, ErrorCode } from '../../lib/errors.js';
import { decryptField, encryptField } from '../../lib/field-crypto.js';

export interface Range {
  from?: Date;
  to?: Date;
  limit: number;
}

export type InsulinKind = 'bolus' | 'basal' | 'correction' | 'other';

export interface InsulinRow {
  id: string;
  units: number;
  kind: string;
  note: string | null;
  takenAt: Date;
}

export interface CarbRow {
  id: string;
  grams: number;
  note: string | null;
  takenAt: Date;
}

export interface NoteRow {
  id: string;
  text: string;
  takenAt: Date;
}

// --- Insulina ---------------------------------------------------------------

export async function listInsulin(
  userId: string,
  range: Range,
): Promise<InsulinRow[]> {
  const conditions = [eq(insulinDoses.userId, userId)];
  if (range.from) conditions.push(gte(insulinDoses.takenAt, range.from));
  if (range.to) conditions.push(lte(insulinDoses.takenAt, range.to));

  const rows = await db
    .select({
      id: insulinDoses.id,
      units: insulinDoses.units,
      kind: insulinDoses.kind,
      note: insulinDoses.note,
      takenAt: insulinDoses.takenAt,
    })
    .from(insulinDoses)
    .where(and(...conditions))
    .orderBy(desc(insulinDoses.takenAt))
    .limit(range.limit);
  return rows.map((r) => ({ ...r, note: decryptField(r.note) }));
}

export async function createInsulin(
  userId: string,
  data: { units: number; kind: InsulinKind; note?: string; takenAt: Date },
): Promise<InsulinRow> {
  const [row] = await db
    .insert(insulinDoses)
    .values({
      userId,
      units: data.units,
      kind: data.kind,
      note: encryptField(data.note ?? null),
      takenAt: data.takenAt,
    })
    .returning();
  return { ...row!, note: decryptField(row!.note) };
}

export async function updateInsulin(
  userId: string,
  id: string,
  data: { units?: number; kind?: InsulinKind; note?: string; takenAt?: Date },
): Promise<InsulinRow> {
  const [row] = await db
    .update(insulinDoses)
    .set({
      ...(data.units !== undefined ? { units: data.units } : {}),
      ...(data.kind !== undefined ? { kind: data.kind } : {}),
      ...(data.note !== undefined ? { note: encryptField(data.note) } : {}),
      ...(data.takenAt !== undefined ? { takenAt: data.takenAt } : {}),
    })
    .where(and(eq(insulinDoses.id, id), eq(insulinDoses.userId, userId)))
    .returning();
  if (!row) throw new AppError(ErrorCode.NOT_FOUND);
  return { ...row, note: decryptField(row.note) };
}

export async function deleteInsulin(userId: string, id: string): Promise<void> {
  const rows = await db
    .delete(insulinDoses)
    .where(and(eq(insulinDoses.id, id), eq(insulinDoses.userId, userId)))
    .returning({ id: insulinDoses.id });
  if (!rows[0]) throw new AppError(ErrorCode.NOT_FOUND);
}

// --- Carboidrati ------------------------------------------------------------

export async function listCarbs(userId: string, range: Range): Promise<CarbRow[]> {
  const conditions = [eq(carbEntries.userId, userId)];
  if (range.from) conditions.push(gte(carbEntries.takenAt, range.from));
  if (range.to) conditions.push(lte(carbEntries.takenAt, range.to));

  const rows = await db
    .select({
      id: carbEntries.id,
      grams: carbEntries.grams,
      note: carbEntries.note,
      takenAt: carbEntries.takenAt,
    })
    .from(carbEntries)
    .where(and(...conditions))
    .orderBy(desc(carbEntries.takenAt))
    .limit(range.limit);
  return rows.map((r) => ({ ...r, note: decryptField(r.note) }));
}

export async function createCarbs(
  userId: string,
  data: { grams: number; note?: string; takenAt: Date },
): Promise<CarbRow> {
  const [row] = await db
    .insert(carbEntries)
    .values({
      userId,
      grams: data.grams,
      note: encryptField(data.note ?? null),
      takenAt: data.takenAt,
    })
    .returning();
  return { ...row!, note: decryptField(row!.note) };
}

export async function updateCarbs(
  userId: string,
  id: string,
  data: { grams?: number; note?: string; takenAt?: Date },
): Promise<CarbRow> {
  const [row] = await db
    .update(carbEntries)
    .set({
      ...(data.grams !== undefined ? { grams: data.grams } : {}),
      ...(data.note !== undefined ? { note: encryptField(data.note) } : {}),
      ...(data.takenAt !== undefined ? { takenAt: data.takenAt } : {}),
    })
    .where(and(eq(carbEntries.id, id), eq(carbEntries.userId, userId)))
    .returning();
  if (!row) throw new AppError(ErrorCode.NOT_FOUND);
  return { ...row, note: decryptField(row.note) };
}

export async function deleteCarbs(userId: string, id: string): Promise<void> {
  const rows = await db
    .delete(carbEntries)
    .where(and(eq(carbEntries.id, id), eq(carbEntries.userId, userId)))
    .returning({ id: carbEntries.id });
  if (!rows[0]) throw new AppError(ErrorCode.NOT_FOUND);
}

// --- Note -------------------------------------------------------------------

export async function listNotes(userId: string, range: Range): Promise<NoteRow[]> {
  const conditions = [eq(notes.userId, userId)];
  if (range.from) conditions.push(gte(notes.takenAt, range.from));
  if (range.to) conditions.push(lte(notes.takenAt, range.to));

  const rows = await db
    .select({ id: notes.id, text: notes.text, takenAt: notes.takenAt })
    .from(notes)
    .where(and(...conditions))
    .orderBy(desc(notes.takenAt))
    .limit(range.limit);
  return rows.map((r) => ({ ...r, text: decryptField(r.text) ?? '' }));
}

export async function createNote(
  userId: string,
  data: { text: string; takenAt: Date },
): Promise<NoteRow> {
  const [row] = await db
    .insert(notes)
    .values({ userId, text: encryptField(data.text) ?? '', takenAt: data.takenAt })
    .returning();
  return { ...row!, text: decryptField(row!.text) ?? '' };
}

export async function updateNote(
  userId: string,
  id: string,
  data: { text?: string; takenAt?: Date },
): Promise<NoteRow> {
  const [row] = await db
    .update(notes)
    .set({
      ...(data.text !== undefined ? { text: encryptField(data.text) ?? '' } : {}),
      ...(data.takenAt !== undefined ? { takenAt: data.takenAt } : {}),
    })
    .where(and(eq(notes.id, id), eq(notes.userId, userId)))
    .returning();
  if (!row) throw new AppError(ErrorCode.NOT_FOUND);
  return { ...row, text: decryptField(row.text) ?? '' };
}

export async function deleteNote(userId: string, id: string): Promise<void> {
  const rows = await db
    .delete(notes)
    .where(and(eq(notes.id, id), eq(notes.userId, userId)))
    .returning({ id: notes.id });
  if (!rows[0]) throw new AppError(ErrorCode.NOT_FOUND);
}

// --- Timeline combinata -----------------------------------------------------

export type TimelineItemType = 'insulin' | 'carbs' | 'note';

export interface TimelineItem {
  id: string;
  type: TimelineItemType;
  at: Date;
  units?: number;
  kind?: string;
  grams?: number;
  text?: string;
  note?: string;
}

/** Unisce insulina, carboidrati e note in un'unica linea temporale. */
export async function getTimeline(
  userId: string,
  range: Range,
): Promise<TimelineItem[]> {
  const [insulin, carbs, noteRows] = await Promise.all([
    listInsulin(userId, range),
    listCarbs(userId, range),
    listNotes(userId, range),
  ]);

  const items: TimelineItem[] = [
    ...insulin.map((r) => ({
      id: r.id,
      type: 'insulin' as const,
      at: r.takenAt,
      units: r.units,
      kind: r.kind,
      ...(r.note ? { note: r.note } : {}),
    })),
    ...carbs.map((r) => ({
      id: r.id,
      type: 'carbs' as const,
      at: r.takenAt,
      grams: r.grams,
      ...(r.note ? { note: r.note } : {}),
    })),
    ...noteRows.map((r) => ({
      id: r.id,
      type: 'note' as const,
      at: r.takenAt,
      text: r.text,
    })),
  ];

  return items
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, range.limit);
}

import { and, desc, eq, gte, or } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { alertLogs, auditLogs, caregiverShares, consentRecords, pushSubscriptions, sessions, userSettings, users } from '../../db/schema/index.js';
import { AppError, ErrorCode } from '../../lib/errors.js';
import { generateToken, sha256 } from '../../lib/crypto.js';
import { config } from '../../config/index.js';
import {
  getEmailProvider,
  renderCaregiverInvite,
  toOutgoingEmail,
} from '../../services/email/index.js';
import { getLatest, getRanges, getReadings, getReadingsWindow } from '../glucose/service.js';
import { getConsentHistory } from '../consent/service.js';
import { getTimeline } from '../events/service.js';
import { listDevices } from '../devices/service.js';

const INVITE_TTL_DAYS = 7;

export interface OutgoingShare {
  id: string;
  invitedEmail: string;
  status: string;
  createdAt: Date;
  acceptedAt: Date | null;
  expiresAt: Date;
  caregiver: { username: string; displayName: string | null } | null;
}

export interface IncomingShare {
  id: string;
  ownerUserId: string;
  owner: { username: string; displayName: string | null };
  acceptedAt: Date | null;
}

function ownerDisplay(row: { displayName: string | null; username: string }): string {
  return row.displayName ?? row.username;
}

export interface AccessLogEntry {
  id: string;
  at: Date;
  actor: { username: string; displayName: string | null } | null;
}

/** Ultimi accessi ai dati del proprietario da parte dei caregiver. */
export async function listAccessLog(ownerId: string): Promise<AccessLogEntry[]> {
  const rows = await db
    .select({
      id: auditLogs.id,
      at: auditLogs.createdAt,
      actorUsername: users.username,
      actorDisplayName: users.displayName,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .where(
      and(
        eq(auditLogs.action, 'sharing.view'),
        eq(auditLogs.targetUserId, ownerId),
      ),
    )
    .orderBy(desc(auditLogs.createdAt))
    .limit(20);

  return rows.map((row) => ({
    id: row.id,
    at: row.at,
    actor: row.actorUsername
      ? { username: row.actorUsername, displayName: row.actorDisplayName }
      : null,
  }));
}

/** Il caregiver rinuncia volontariamente a una condivisione. */
export async function leaveShare(
  caregiverId: string,
  shareId: string,
): Promise<void> {
  const rows = await db
    .update(caregiverShares)
    .set({ status: 'revoked', caregiverUserId: null })
    .where(
      and(
        eq(caregiverShares.id, shareId),
        eq(caregiverShares.caregiverUserId, caregiverId),
        eq(caregiverShares.status, 'accepted'),
      ),
    )
    .returning({ id: caregiverShares.id });
  if (!rows[0]) throw new AppError(ErrorCode.NOT_FOUND);
}

/** Condivisioni create dall'utente (verso i caregiver). */
export async function listOutgoing(ownerId: string): Promise<OutgoingShare[]> {
  const rows = await db
    .select({
      id: caregiverShares.id,
      invitedEmail: caregiverShares.invitedEmail,
      status: caregiverShares.status,
      createdAt: caregiverShares.createdAt,
      acceptedAt: caregiverShares.acceptedAt,
      expiresAt: caregiverShares.expiresAt,
      caregiverUsername: users.username,
      caregiverDisplayName: users.displayName,
    })
    .from(caregiverShares)
    .leftJoin(users, eq(users.id, caregiverShares.caregiverUserId))
    .where(eq(caregiverShares.ownerUserId, ownerId))
    .orderBy(desc(caregiverShares.createdAt));

  return rows.map((r) => ({
    id: r.id,
    invitedEmail: r.invitedEmail,
    status: r.status,
    createdAt: r.createdAt,
    acceptedAt: r.acceptedAt,
    expiresAt: r.expiresAt,
    caregiver:
      r.status === 'accepted' && r.caregiverUsername
        ? {
            username: r.caregiverUsername,
            displayName: r.caregiverDisplayName,
          }
        : null,
  }));
}

/** Condivisioni ricevute (dove l'utente e' il caregiver). */
export async function listIncoming(caregiverId: string): Promise<IncomingShare[]> {
  const rows = await db
    .select({
      id: caregiverShares.id,
      ownerUserId: caregiverShares.ownerUserId,
      acceptedAt: caregiverShares.acceptedAt,
      ownerUsername: users.username,
      ownerDisplayName: users.displayName,
    })
    .from(caregiverShares)
    .innerJoin(users, eq(users.id, caregiverShares.ownerUserId))
    .where(
      and(
        eq(caregiverShares.caregiverUserId, caregiverId),
        eq(caregiverShares.status, 'accepted'),
      ),
    )
    .orderBy(desc(caregiverShares.acceptedAt));

  return rows.map((r) => ({
    id: r.id,
    ownerUserId: r.ownerUserId,
    owner: { username: r.ownerUsername, displayName: r.ownerDisplayName },
    acceptedAt: r.acceptedAt,
  }));
}

/**
 * Invia un invito a un caregiver per l'indirizzo email indicato.
 * Crea (o rinnova) una condivisione in attesa e spedisce l'email con il link.
 */
export async function inviteCaregiver(
  ownerId: string,
  email: string,
): Promise<OutgoingShare> {
  const normalized = email.trim().toLowerCase();

  const ownerRows = await db
    .select({ email: users.email, username: users.username, displayName: users.displayName, locale: users.locale })
    .from(users)
    .where(eq(users.id, ownerId))
    .limit(1);
  const owner = ownerRows[0];
  if (!owner) throw new AppError(ErrorCode.NOT_FOUND);

  if (owner.email.toLowerCase() === normalized) {
    throw new AppError(ErrorCode.SHARE_SELF);
  }

  // Riusa un invito pendente verso lo stesso indirizzo (rinnova il token).
  const existing = await db
    .select()
    .from(caregiverShares)
    .where(
      and(
        eq(caregiverShares.ownerUserId, ownerId),
        eq(caregiverShares.invitedEmail, normalized),
        eq(caregiverShares.status, 'pending'),
      ),
    )
    .limit(1);

  const token = generateToken();
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

  let shareId: string;
  if (existing[0]) {
    shareId = existing[0].id;
    await db
      .update(caregiverShares)
      .set({ tokenHash, expiresAt })
      .where(eq(caregiverShares.id, shareId));
  } else {
    const alreadyAccepted = await db
      .select({ id: caregiverShares.id })
      .from(caregiverShares)
      .where(
        and(
          eq(caregiverShares.ownerUserId, ownerId),
          eq(caregiverShares.invitedEmail, normalized),
          eq(caregiverShares.status, 'accepted'),
        ),
      )
      .limit(1);
    if (alreadyAccepted[0]) throw new AppError(ErrorCode.SHARE_ALREADY);

    const [created] = await db
      .insert(caregiverShares)
      .values({
        ownerUserId: ownerId,
        invitedEmail: normalized,
        tokenHash,
        expiresAt,
      })
      .returning();
    shareId = created!.id;
  }

  const url = `${config.APP_BASE_URL}/caregiver/accept?token=${encodeURIComponent(token)}`;
  const rendered = renderCaregiverInvite(owner.locale, ownerDisplay(owner), url);
  try {
    await getEmailProvider().send(toOutgoingEmail(normalized, rendered));
  } catch {
    // L'email e' best-effort: l'invito resta comunque creato e visibile.
  }

  const rows = await listOutgoing(ownerId);
  return rows.find((r) => r.id === shareId)!;
}

/** Revoca una condivisione (solo il proprietario). */
export async function revokeShare(ownerId: string, id: string): Promise<void> {
  const rows = await db
    .update(caregiverShares)
    .set({ status: 'revoked' })
    .where(and(eq(caregiverShares.id, id), eq(caregiverShares.ownerUserId, ownerId)))
    .returning({ id: caregiverShares.id });
  if (!rows[0]) throw new AppError(ErrorCode.NOT_FOUND);
}

export interface InvitePreview {
  email: string;
  ownerUserId: string;
  owner: { username: string; displayName: string | null };
  expiresAt: Date;
  existingUser: boolean;
}

/**
 * Dettagli pubblici di un invito, usati dalla pagina di registrazione
 * caregiver. Il token è il segreto: senza di esso non si ottiene nulla.
 */
export async function getInviteForRegistration(
  token: string,
  email?: string,
): Promise<InvitePreview> {
  const rows = await db
    .select({
      invitedEmail: caregiverShares.invitedEmail,
      status: caregiverShares.status,
      expiresAt: caregiverShares.expiresAt,
      ownerUserId: caregiverShares.ownerUserId,
      ownerUsername: users.username,
      ownerDisplayName: users.displayName,
    })
    .from(caregiverShares)
    .innerJoin(users, eq(users.id, caregiverShares.ownerUserId))
    .where(eq(caregiverShares.tokenHash, sha256(token)))
    .limit(1);

  const share = rows[0];
  if (!share || share.status !== 'pending') {
    throw new AppError(ErrorCode.TOKEN_INVALID);
  }
  if (share.expiresAt.getTime() < Date.now()) {
    throw new AppError(ErrorCode.TOKEN_EXPIRED);
  }
  if (email && share.invitedEmail !== email.trim().toLowerCase()) {
    throw new AppError(ErrorCode.TOKEN_INVALID);
  }

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, share.invitedEmail))
    .limit(1);

  return {
    email: share.invitedEmail,
    ownerUserId: share.ownerUserId,
    owner: {
      username: share.ownerUsername,
      displayName: share.ownerDisplayName,
    },
    expiresAt: share.expiresAt,
    existingUser: Boolean(existing[0]),
  };
}

/** Accetta un invito: collega il caregiver e attiva la condivisione. */
export async function acceptInvite(
  token: string,
  caregiverUserId: string,
): Promise<{ ownerUserId: string }> {  const tokenHash = sha256(token);
  const rows = await db
    .select()
    .from(caregiverShares)
    .where(eq(caregiverShares.tokenHash, tokenHash))
    .limit(1);

  const share = rows[0];
  if (!share || share.status !== 'pending') {
    throw new AppError(ErrorCode.TOKEN_INVALID);
  }
  if (share.expiresAt.getTime() < Date.now()) {
    throw new AppError(ErrorCode.TOKEN_EXPIRED);
  }
  if (share.ownerUserId === caregiverUserId) {
    throw new AppError(ErrorCode.SHARE_SELF);
  }

  // L'invito è legato all'indirizzo email: impedisce di accettarlo da un
  // account diverso, anche se il link è stato inoltrato.
  const caregiverRows = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, caregiverUserId))
    .limit(1);
  if (
    !caregiverRows[0] ||
    caregiverRows[0].email.toLowerCase() !== share.invitedEmail.toLowerCase()
  ) {
    throw new AppError(ErrorCode.TOKEN_INVALID);
  }

  await db
    .update(caregiverShares)
    .set({
      caregiverUserId,
      status: 'accepted',
      acceptedAt: new Date(),
      tokenHash: sha256(generateToken()),
    })
    .where(eq(caregiverShares.id, share.id));

  return { ownerUserId: share.ownerUserId };
}

/** True se il caregiver ha accesso in sola lettura ai dati del proprietario. */
export async function hasCaregiverAccess(
  caregiverId: string,
  ownerId: string,
): Promise<boolean> {
  const rows = await db
    .select({ id: caregiverShares.id })
    .from(caregiverShares)
    .where(
      and(
        eq(caregiverShares.ownerUserId, ownerId),
        eq(caregiverShares.caregiverUserId, caregiverId),
        eq(caregiverShares.status, 'accepted'),
      ),
    )
    .limit(1);
  return Boolean(rows[0]);
}

export interface SharedOverview {
  owner: { username: string; displayName: string | null };
  ranges: Awaited<ReturnType<typeof getRanges>>;
  latest: Awaited<ReturnType<typeof getLatest>>;
  readings: Awaited<ReturnType<typeof getReadingsWindow>>;
  timeline: Awaited<ReturnType<typeof getTimeline>>;
  devices: Awaited<ReturnType<typeof listDevices>>;
}

/**
 * Anteprima in sola lettura dei dati del proprietario, per il caregiver
 * autorizzato. Non espone impostazioni, credenziali o dati di account.
 */
export async function getSharedOverview(ownerId: string): Promise<SharedOverview> {
  const ownerRows = await db
    .select({ username: users.username, displayName: users.displayName })
    .from(users)
    .where(eq(users.id, ownerId))
    .limit(1);
  const owner = ownerRows[0];
  if (!owner) throw new AppError(ErrorCode.NOT_FOUND);

  const [ranges, latest, readings, timeline, devices] = await Promise.all([
    getRanges(ownerId),
    getLatest(ownerId),
    getReadingsWindow(ownerId, new Date(Date.now() - 24 * 3_600_000), new Date()),
    getTimeline(ownerId, { limit: 100 }),
    listDevices(ownerId, { limit: 50 }),
  ]);

  return {
    owner: { username: owner.username, displayName: owner.displayName },
    ranges,
    latest,
    readings,
    timeline,
    devices,
  };
}

/** Metadati e sezioni "piccole" dell'export (le letture sono paginate a parte). */
async function buildExportMetadata(userId: string) {
  const userRows = await db
    .select({
      id: users.id,
      email: users.email,
      pendingEmail: users.pendingEmail,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      locale: users.locale,
      timezone: users.timezone,
      emailVerifiedAt: users.emailVerifiedAt,
      totpEnabled: users.totpEnabled,
      ageConfirmed: users.ageConfirmed,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const user = userRows[0];
  if (!user) throw new AppError(ErrorCode.NOT_FOUND);

  const since = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
  const [
    ranges,
    settingsRows,
    consents,
    timeline,
    devices,
    shares,
    sessionRows,
    pushRows,
    auditRows,
    alertRows,
  ] = await Promise.all([
    getRanges(userId),
    db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
    getConsentHistory(userId),
    getTimeline(userId, { limit: 100000 }),
    listDevices(userId, { limit: 1000 }),
    db
      .select({
        id: caregiverShares.id,
        invitedEmail: caregiverShares.invitedEmail,
        status: caregiverShares.status,
        createdAt: caregiverShares.createdAt,
        acceptedAt: caregiverShares.acceptedAt,
      })
      .from(caregiverShares)
      .where(
        or(
          eq(caregiverShares.ownerUserId, userId),
          eq(caregiverShares.caregiverUserId, userId),
        ),
      ),
    db
      .select({
        id: sessions.id,
        userAgent: sessions.userAgent,
        ipAddress: sessions.ipAddress,
        createdAt: sessions.createdAt,
        lastUsedAt: sessions.lastUsedAt,
        expiresAt: sessions.expiresAt,
        revokedAt: sessions.revokedAt,
      })
      .from(sessions)
      .where(eq(sessions.userId, userId))
      .orderBy(desc(sessions.createdAt)),
    db
      .select({
        endpoint: pushSubscriptions.endpoint,
        userAgent: pushSubscriptions.userAgent,
        createdAt: pushSubscriptions.createdAt,
        lastUsedAt: pushSubscriptions.lastUsedAt,
      })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId)),
    db
      .select({
        action: auditLogs.action,
        resource: auditLogs.resource,
        resourceId: auditLogs.resourceId,
        ipAddress: auditLogs.ipAddress,
        userAgent: auditLogs.userAgent,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .where(
        and(
          gte(auditLogs.createdAt, since),
          or(
            eq(auditLogs.actorUserId, userId),
            eq(auditLogs.targetUserId, userId),
          ),
        ),
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(10000),
    db
      .select({
        kind: alertLogs.kind,
        pushSent: alertLogs.pushSent,
        emailSent: alertLogs.emailSent,
        createdAt: alertLogs.createdAt,
      })
      .from(alertLogs)
      .where(eq(alertLogs.userId, userId))
      .orderBy(desc(alertLogs.createdAt))
      .limit(10000),
  ]);

  return {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    account: user,
    settings: settingsRows[0] ?? null,
    glucoseRanges: ranges,
    consents,
    events: timeline,
    devices,
    caregiverShares: shares,
    sessions: sessionRows,
    pushSubscriptions: pushRows,
    auditLogs: auditRows,
    alertHistory: alertRows,
  };
}

/** Esporta tutti i dati personali dell'utente (portabilita', GDPR art. 20). */
export async function exportUserData(userId: string) {
  const metadata = await buildExportMetadata(userId);
  const readings = await getReadingsWindow(
    userId,
    new Date(0),
    new Date(),
    2016,
    1000,
  );
  return { ...metadata, readings };
}

/**
 * Scrive l'export come JSON chunked: la risposta inizia subito e le letture
 * vengono paginate, senza costruire un unico oggetto da 2M righe in memoria.
 */
export async function streamUserExport(
  userId: string,
  write: (chunk: string) => Promise<void>,
): Promise<void> {
  const metadata = await buildExportMetadata(userId);
  const {
    schemaVersion,
    exportedAt,
    account,
    settings,
    glucoseRanges,
    consents,
    events,
    devices,
    caregiverShares,
    sessions: sessionRows,
    pushSubscriptions,
    auditLogs,
    alertHistory,
  } = metadata;

  const fixed = {
    schemaVersion,
    exportedAt,
    account,
    settings,
    glucoseRanges,
    consents,
  };
  await write(`${JSON.stringify(fixed).slice(0, -1)},"readings":[`);

  const pageLimit = 2016;
  let cursor = new Date();
  let first = true;
  for (let page = 0; page < 1000; page += 1) {
    const rows = await getReadings(userId, { to: cursor, limit: pageLimit });
    for (const row of rows) {
      await write(`${first ? '' : ','}${JSON.stringify(row)}`);
      first = false;
    }
    if (rows.length < pageLimit) break;
    const oldest = rows[rows.length - 1];
    if (!oldest) break;
    const next = new Date(oldest.measuredAt.getTime() - 1);
    if (next >= cursor) break;
    cursor = next;
  }

  await write(
    `],"events":${JSON.stringify(events)}` +
      `,"devices":${JSON.stringify(devices)}` +
      `,"caregiverShares":${JSON.stringify(caregiverShares)}` +
      `,"sessions":${JSON.stringify(sessionRows)}` +
      `,"pushSubscriptions":${JSON.stringify(pushSubscriptions)}` +
      `,"auditLogs":${JSON.stringify(auditLogs)}` +
      `,"alertHistory":${JSON.stringify(alertHistory)}}`,
  );
}

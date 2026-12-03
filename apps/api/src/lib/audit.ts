import { db } from '../db/index.js';
import { auditLogs } from '../db/schema/index.js';

export interface AuditEntry {
  actorUserId?: string | null;
  targetUserId?: string | null;
  action: string;
  resource?: string;
  resourceId?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Registra una voce di audit. Best-effort: un errore qui non deve mai
 * far fallire l'operazione principale. Non inserire mai dati sanitari.
 */
export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorUserId: entry.actorUserId ?? null,
      targetUserId: entry.targetUserId ?? null,
      action: entry.action,
      resource: entry.resource ?? null,
      resourceId: entry.resourceId ?? null,
      ipAddress: entry.ipAddress ?? null,
      userAgent: entry.userAgent ?? null,
      metadata: entry.metadata ?? null,
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Audit log fallito:', err);
  }
}

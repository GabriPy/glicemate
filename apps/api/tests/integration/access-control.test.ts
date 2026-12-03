import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, queryClient } from '../../src/db/index.js';
import { runMigrations } from '../../src/db/migrate.js';
import {
  caregiverShares,
  insulinDoses,
  users,
  userSettings,
} from '../../src/db/schema/index.js';
import { sha256 } from '../../src/lib/crypto.js';
import {
  createInsulin,
  deleteInsulin,
  listInsulin,
  updateInsulin,
} from '../../src/modules/events/service.js';
import {
  acceptInvite,
  exportUserData,
  hasCaregiverAccess,
  listOutgoing,
  revokeShare,
} from '../../src/modules/sharing/service.js';

/**
 * Test di integrazione su un PostgreSQL reale: verificano che l'isolamento tra
 * utenti, l'accesso caregiver e la cancellazione a cascata siano garantiti dal
 * backend (non dal frontend). Vedi vitest.integration.config.ts per l'avvio.
 */

function tag() {
  return crypto.randomUUID().slice(0, 8);
}

async function createUser(prefix: string): Promise<{ id: string; email: string }> {
  const t = tag();
  const email = `${prefix}-${t}@example.test`;
  const [row] = await db
    .insert(users)
    .values({
      email,
      username: `${prefix}_${t}`,
      passwordHash: 'not-a-real-hash',
      ageConfirmed: true,
    })
    .returning({ id: users.id });
  await db.insert(userSettings).values({ userId: row!.id });
  return { id: row!.id, email };
}

beforeAll(async () => {
  await runMigrations();
});

afterAll(async () => {
  await queryClient.end();
});

describe('isolamento tra utenti', () => {
  it('non permette di leggere, modificare o cancellare i dati altrui', async () => {
    const a = await createUser('iso-a');
    const b = await createUser('iso-b');

    const doseA = await createInsulin(a.id, {
      units: 3,
      kind: 'bolus',
      takenAt: new Date(),
    });
    const doseB = await createInsulin(b.id, {
      units: 5,
      kind: 'bolus',
      takenAt: new Date(),
    });

    const listA = await listInsulin(a.id, { limit: 100 });
    expect(listA.map((d) => d.id)).toEqual([doseA.id]);
    expect(listA.map((d) => d.id)).not.toContain(doseB.id);

    await expect(updateInsulin(a.id, doseB.id, { units: 99 })).rejects.toThrow();
    await expect(deleteInsulin(a.id, doseB.id)).rejects.toThrow();

    // Il dato di B resta invariato.
    const stillB = await listInsulin(b.id, { limit: 100 });
    expect(stillB[0]?.units).toBe(5);
  });
});

describe('accesso caregiver', () => {
  it('accede solo dopo l accettazione e la revoca ha effetto immediato', async () => {
    const owner = await createUser('owner');
    const caregiver = await createUser('cg');
    const stranger = await createUser('stranger');

    // Invito creato manualmente con token noto (l'invio email e' best-effort).
    const token = crypto.randomBytes(24).toString('base64url');
    await db.insert(caregiverShares).values({
      ownerUserId: owner.id,
      invitedEmail: caregiver.email,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    // Prima dell'accettazione nessuno ha accesso.
    expect(await hasCaregiverAccess(caregiver.id, owner.id)).toBe(false);
    expect(await hasCaregiverAccess(stranger.id, owner.id)).toBe(false);

    const accepted = await acceptInvite(token, caregiver.id);
    expect(accepted.ownerUserId).toBe(owner.id);

    expect(await hasCaregiverAccess(caregiver.id, owner.id)).toBe(true);
    expect(await hasCaregiverAccess(stranger.id, owner.id)).toBe(false);

    // Un estraneo non puo' revocare la condivisione altrui.
    const outgoing = await listOutgoing(owner.id);
    const shareId = outgoing[0]!.id;
    await expect(revokeShare(stranger.id, shareId)).rejects.toThrow();

    await revokeShare(owner.id, shareId);
    expect(await hasCaregiverAccess(caregiver.id, owner.id)).toBe(false);
  });
});

describe('export e cancellazione account', () => {
  it('l export contiene solo i dati del richiedente', async () => {
    const a = await createUser('exp-a');
    const b = await createUser('exp-b');
    await createInsulin(b.id, { units: 7, kind: 'bolus', takenAt: new Date() });

    const data = await exportUserData(a.id);
    expect(data.account.id).toBe(a.id);
    expect(data.events).toEqual([]);
    expect(data.readings).toEqual([]);
  });

  it('la cancellazione rimuove a cascata tutti i dati collegati', async () => {
    const u = await createUser('del');
    await createInsulin(u.id, { units: 2, kind: 'basal', takenAt: new Date() });
    await db.insert(caregiverShares).values({
      ownerUserId: u.id,
      invitedEmail: 'x@example.test',
      tokenHash: sha256(crypto.randomBytes(16).toString('hex')),
      expiresAt: new Date(Date.now() + 60_000),
    });

    await db.delete(users).where(eq(users.id, u.id));

    const doses = await db
      .select({ id: insulinDoses.id })
      .from(insulinDoses)
      .where(eq(insulinDoses.userId, u.id));
    const shares = await db
      .select({ id: caregiverShares.id })
      .from(caregiverShares)
      .where(eq(caregiverShares.ownerUserId, u.id));
    const settings = await db
      .select({ id: userSettings.userId })
      .from(userSettings)
      .where(eq(userSettings.userId, u.id));

    expect(doses).toEqual([]);
    expect(shares).toEqual([]);
    expect(settings).toEqual([]);
  });
});

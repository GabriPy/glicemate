import { describe, it, expect } from 'vitest';
import { acceptInviteSchema, inviteCaregiverSchema } from '../src/modules/sharing/schemas.js';

describe('schemi condivisione caregiver', () => {
  it('valida un invito con email corretta', () => {
    expect(inviteCaregiverSchema.safeParse({ email: 'care@example.com' }).success).toBe(
      true,
    );
    expect(inviteCaregiverSchema.safeParse({ email: 'non-email' }).success).toBe(false);
    expect(inviteCaregiverSchema.safeParse({}).success).toBe(false);
  });

  it('richiede un token non vuoto per accettare', () => {
    expect(acceptInviteSchema.safeParse({ token: 'abc123' }).success).toBe(true);
    expect(acceptInviteSchema.safeParse({ token: '' }).success).toBe(false);
  });
});

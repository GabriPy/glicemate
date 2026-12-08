import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email().max(255),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, 'USERNAME_FORMAT'),
  password: z.string().min(1).max(200),
  displayName: z.string().max(80).optional(),
  ageConfirmed: z.boolean(),
  acceptedTerms: z.boolean(),
  acceptedPrivacy: z.boolean(),
  // Consenso ESPLICITO, separato, al trattamento dei dati sanitari (art. 9).
  acceptedHealth: z.boolean(),
  locale: z.string().max(5).optional(),
});

export const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(200),
  totpCode: z.string().max(20).optional(),
});

export const updateProfileSchema = z.object({
  displayName: z.string().max(80).nullable(),
});

export const changeEmailSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(200),
});

export const upgradeOwnerSchema = z.object({
  acceptedHealth: z.literal(true),
});

export const registerCaregiverSchema = z.object({
  token: z.string().min(10).max(200),
  email: z.string().email().max(255),
  password: z.string().min(1).max(200),
  ageConfirmed: z.boolean(),
  acceptedTerms: z.boolean(),
  acceptedPrivacy: z.boolean(),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10).max(200),
});

export const emailOnlySchema = z.object({
  email: z.string().email().max(255),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10).max(200),
  password: z.string().min(1).max(200),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(1).max(200),
});

export const totpCodeSchema = z.object({
  code: z.string().min(6).max(20),
});

export const setupTotpSchema = z.object({
  password: z.string().min(1).max(200),
});

export const disableTotpSchema = z.object({
  password: z.string().min(1).max(200),
  code: z.string().min(6).max(20),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1).max(200),
});

export type RegisterBody = z.infer<typeof registerSchema>;
export type LoginBody = z.infer<typeof loginSchema>;

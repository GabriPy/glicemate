import argon2 from 'argon2';

/**
 * Hashing password con Argon2id (parametri OWASP-ish 2024+).
 * Mai salvare password in chiaro o con hash reversibili.
 */
const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
};

export const PASSWORD_MIN_LENGTH = 10;

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(
  hash: string,
  password: string,
): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export interface PasswordStrengthResult {
  ok: boolean;
  /** Codici motivo per la UI, non tradotti (il frontend li mappa). */
  reasons: Array<
    'TOO_SHORT' | 'NEEDS_LETTER' | 'NEEDS_NUMBER' | 'NEEDS_UPPER' | 'COMMON'
  >;
}

const COMMON_PASSWORDS = new Set([
  'password',
  '1234567890',
  'qwertyuiop',
  'password123',
  'glicemate',
  'letmein123',
]);

/**
 * Requisiti minimi di robustezza (volutamente permissivi ma non banali).
 * Non imponiamo caratteri speciali obbligatori, ma blocchiamo le password piu'
 * comuni e richiediamo lunghezza + varieta'.
 */
export function checkPasswordStrength(password: string): PasswordStrengthResult {
  const reasons: PasswordStrengthResult['reasons'] = [];

  if (password.length < PASSWORD_MIN_LENGTH) reasons.push('TOO_SHORT');
  if (!/[a-zA-Z]/.test(password)) reasons.push('NEEDS_LETTER');
  if (!/[0-9]/.test(password)) reasons.push('NEEDS_NUMBER');
  if (password.length > 0 && !/[A-Z]/.test(password)) reasons.push('NEEDS_UPPER');
  if (COMMON_PASSWORDS.has(password.toLowerCase())) reasons.push('COMMON');

  return { ok: reasons.length === 0, reasons };
}

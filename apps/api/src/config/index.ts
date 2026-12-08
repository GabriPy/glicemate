import 'dotenv/config';
import { z } from 'zod';

/**
 * Schema delle variabili d'ambiente. Fallisce all'avvio se manca qualcosa
 * di obbligatorio o se i valori non sono coerenti: meglio un errore chiaro
 * al boot che un comportamento imprevedibile a runtime.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  APP_NAME: z.string().min(1).default('Glicemate'),
  APP_BASE_URL: z.string().url().default('http://localhost:5173'),
  API_BASE_URL: z.string().url().default('http://localhost:3000'),
  APP_DOMAIN: z.string().default('glicemate.local'),
  APP_LOCALES: z.string().default('it,en'),
  APP_MIN_AGE: z.coerce.number().int().min(0).default(16),

  API_PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  DATABASE_URL: z.string().min(1),

  SESSION_SECRET: z.string().min(16),
  ENCRYPTION_KEY: z.string().min(1),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  SESSION_IDLE_HOURS: z.coerce.number().int().positive().default(72),

  // Cifratura applicativa dei campi sanitari liberi (busta "gmenc").
  // Se DATA_ENCRYPTION_KEY non e' impostata si riusa ENCRYPTION_KEY.
  DATA_ENCRYPTION_KEY: z.string().optional(),
  DATA_ENCRYPTION_KEY_VERSION: z.coerce.number().int().positive().default(1),
  // Chiave della versione precedente, presente solo durante una rotazione.
  DATA_ENCRYPTION_KEY_PREVIOUS: z.string().optional(),

  EMAIL_PROVIDER: z.enum(['console', 'smtp']).default('console'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default('no-reply@glicemate.local'),
  MAIL_FROM_NAME: z.string().default('Glicemate'),

  // Casella che riceve le segnalazioni di sicurezza (opzionale).
  SECURITY_REPORT_EMAIL: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  SECURITY_REPORT_RETENTION_DAYS: z.coerce.number().int().positive().default(365),

  // Token interno per la dashboard admin. Non viene mai esposto al browser:
  // lo inietta il reverse proxy admin come header X-Admin-Token.
  ADMIN_API_TOKEN: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined)
    .refine((value) => !value || value.length >= 32, {
      message: 'ADMIN_API_TOKEN deve essere lungo almeno 32 caratteri',
    }),

  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional(),

  GLUROO_MOCK_BASE_URL: z.string().optional(),
  GLUROO_SYNC_INTERVAL_MINUTES: z.coerce.number().int().positive().default(2),
  ALERT_CHECK_INTERVAL_MINUTES: z.coerce.number().int().positive().default(5),

  // Job periodico di pulizia e relative finestre di retention.
  CLEANUP_INTERVAL_MINUTES: z.coerce.number().int().positive().default(60),
  // Gli audit log piu' vecchi di N giorni vengono eliminati (default 12 mesi).
  AUDIT_LOG_RETENTION_DAYS: z.coerce.number().int().positive().default(365),
  // Storico avvisi (solo esito tecnico): eliminato dopo N giorni.
  ALERT_LOG_RETENTION_DAYS: z.coerce.number().int().positive().default(90),
  // Account registrati ma mai verificati: eliminati dopo N giorni.
  UNVERIFIED_ACCOUNT_RETENTION_DAYS: z.coerce.number().int().positive().default(7),

  // Retention degli account verificati inattivi. Disabilitata di default:
  // va attivata solo dopo approvazione di privacy/termini.
  INACTIVE_ACCOUNT_RETENTION_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  INACTIVE_ACCOUNT_PAUSE_DAYS: z.coerce.number().int().positive().default(90),
  INACTIVE_ACCOUNT_WARNING_DAYS: z.coerce.number().int().positive().default(548),
  INACTIVE_ACCOUNT_DELETION_DAYS: z.coerce.number().int().positive().default(730),
  INACTIVE_ACCOUNT_FINAL_WARNING_DAYS: z.coerce
    .number()
    .int()
    .positive()
    .default(30),
});

export type AppConfig = z.infer<typeof envSchema> & {
  isProduction: boolean;
  isDevelopment: boolean;
  locales: string[];
};

function loadConfig(): AppConfig {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    // eslint-disable-next-line no-console
    console.error(`Configurazione non valida:\n${issues}`);
    process.exit(1);
  }

  const env = parsed.data;

  // Validazione della chiave di cifratura: 32 byte in base64 o 64 char hex.
  const keyBytes = Buffer.from(env.ENCRYPTION_KEY, 'base64');
  const isHex = /^[0-9a-fA-F]{64}$/.test(env.ENCRYPTION_KEY);
  if (keyBytes.length !== 32 && !isHex) {
    // eslint-disable-next-line no-console
    console.error(
      'ENCRYPTION_KEY non valida: servono 32 byte in base64 (44 char) oppure 64 caratteri esadecimali.',
    );
    process.exit(1);
  }

  // Le chiavi di cifratura dei campi sanitari, se fornite, devono avere la
  // stessa forma di ENCRYPTION_KEY (32 byte), altrimenti falliscono a runtime.
  const isValidKey = (raw: string): boolean => {
    const bytes = Buffer.from(raw, 'base64');
    return bytes.length === 32 || /^[0-9a-fA-F]{64}$/.test(raw);
  };
  for (const [name, value] of [
    ['DATA_ENCRYPTION_KEY', env.DATA_ENCRYPTION_KEY],
    ['DATA_ENCRYPTION_KEY_PREVIOUS', env.DATA_ENCRYPTION_KEY_PREVIOUS],
  ] as const) {
    if (value && !isValidKey(value)) {
      // eslint-disable-next-line no-console
      console.error(
        `${name} non valida: servono 32 byte in base64 (44 char) oppure 64 caratteri esadecimali.`,
      );
      process.exit(1);
    }
  }

  return {
    ...env,
    locales: env.APP_LOCALES.split(',')
      .map((l) => l.trim())
      .filter(Boolean),
    isProduction: env.NODE_ENV === 'production',
    isDevelopment: env.NODE_ENV === 'development',
  };
}

export const config = loadConfig();

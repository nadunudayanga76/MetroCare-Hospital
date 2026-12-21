import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  API_PREFIX: z.string().default('/api/v1'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  MONGODB_URI: z
    .string()
    .min(1, 'MONGODB_URI is required')
    .default('mongodb://127.0.0.1:27017/hms_dev'),
  MONGODB_MAX_POOL_SIZE: z.coerce.number().int().min(1).default(20),
  MONGODB_MIN_POOL_SIZE: z.coerce.number().int().min(0).default(2),

  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters')
    .default('dev_only_jwt_access_secret_key_change_in_production_32chars_min'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters')
    .default('dev_only_jwt_refresh_secret_key_change_in_production_32chars_min'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
  COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
  SESSION_IDLE_TIMEOUT_MINUTES: z.coerce.number().int().min(5).default(30),
  LOGIN_MAX_FAILED_ATTEMPTS: z.coerce.number().int().min(3).default(5),
  LOGIN_LOCKOUT_MINUTES: z.coerce.number().int().min(1).default(15),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(10).default(200),
  AUTH_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(5).default(10),

  HOSPITAL_NAME: z.string().default('MetroCare Hospital Colombo'),
  HOSPITAL_TIMEZONE: z.string().default('Asia/Colombo'),
  DEFAULT_CURRENCY: z.string().default('LKR'),
  DEFAULT_TAX_RATE: z.coerce.number().min(0).max(100).default(0),
  PHARMACY_EXPIRY_ALERT_DAYS: z.coerce.number().int().min(1).default(60),

  STRIPE_SECRET_KEY: z.string().optional().default(''),
  STRIPE_PUBLISHABLE_KEY: z.string().optional().default(''),
  STRIPE_CURRENCY: z.string().default('lkr'),

  STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
  LOCAL_UPLOAD_DIR: z.string().default('./private_uploads'),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().min(1).max(50).default(10),
  MAIL_PROVIDER: z.enum(['console', 'smtp']).default('console')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${formatted}`);
}

export const env = parsed.data;
export type Env = typeof env;

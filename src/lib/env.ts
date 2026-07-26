/**
 * Environment variable validation and configuration.
 *
 * Server-only: the schema includes SUPABASE_SERVICE_ROLE_KEY, which must never
 * reach the client bundle. Validation is lazy (first `getEnv()` call at request
 * time) so a missing var surfaces as a clear error instead of `undefined!`.
 */

import 'server-only';
import { z } from 'zod';

/** `Name <addr@domain>` -> `addr@domain`; a bare address is returned unchanged. */
function extractAddress(value: string): string {
  const match = value.match(/<([^>]+)>\s*$/);
  return (match ? match[1] : value).trim();
}

const envSchema = z.object({
  // Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.url('Invalid Supabase URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'Supabase anon key required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'Supabase service role key required'),

  // Notifications (optional)
  FONNTE_API_TOKEN: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  // Resend accepts both `addr@domain` and the display form `Name <addr@domain>`,
  // so a bare z.email() would reject the documented value in .env.example.
  NOTIFICATION_FROM_EMAIL: z
    .string()
    .refine((v) => z.email().safeParse(extractAddress(v)).success, {
      message: 'Must be an email address, optionally as "Name <addr@domain>"',
    })
    .optional(),

  // n8n webhooks (optional)
  N8N_WEBHOOK_URL: z.url().optional(),
  N8N_WEBHOOK_SECRET: z.string().optional(),

  // Application
  NEXT_PUBLIC_APP_URL: z.url().default('http://localhost:3000'),
  CRON_SECRET: z.string().optional(),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

type Env = z.infer<typeof envSchema>;

let validatedEnv: Env | null = null;

/**
 * Get validated environment variables
 * Throws error if validation fails
 */
export function getEnv(): Env {
  if (validatedEnv) return validatedEnv;

  // Next.js inlines `process.env.NEXT_PUBLIC_*` at build time only for literal
  // member accesses, so they are read explicitly rather than via spread.
  const result = envSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    FONNTE_API_TOKEN: process.env.FONNTE_API_TOKEN,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    NOTIFICATION_FROM_EMAIL: process.env.NOTIFICATION_FROM_EMAIL,
    N8N_WEBHOOK_URL: process.env.N8N_WEBHOOK_URL,
    N8N_WEBHOOK_SECRET: process.env.N8N_WEBHOOK_SECRET,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    CRON_SECRET: process.env.CRON_SECRET,
    NODE_ENV: process.env.NODE_ENV,
  });

  if (!result.success) {
    const errors = result.error.issues
      .map((e) => `  ${e.path.join('.')}: ${e.message}`)
      .join('\n');
    throw new Error(
      `Environment variable validation failed:\n${errors}`
    );
  }

  validatedEnv = result.data;
  return validatedEnv;
}

/**
 * Public base URL, without a trailing slash so callers can append paths.
 * Used to build links inside notifications, which are read outside the browser
 * and therefore cannot use relative URLs.
 */
export function getAppUrl(): string {
  return getEnv().NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');
}

/**
 * Check if notifications are configured
 */
export function hasEmailNotifications(): boolean {
  const env = getEnv();
  return !!(env.RESEND_API_KEY && env.NOTIFICATION_FROM_EMAIL);
}

/**
 * Check if WhatsApp notifications are configured
 */
export function hasWhatsAppNotifications(): boolean {
  const env = getEnv();
  return !!env.FONNTE_API_TOKEN;
}

/**
 * Check if n8n webhooks are configured
 */
export function hasN8nWebhooks(): boolean {
  const env = getEnv();
  return !!(env.N8N_WEBHOOK_URL && env.N8N_WEBHOOK_SECRET);
}

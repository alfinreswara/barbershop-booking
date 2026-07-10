/**
 * Environment variable validation and configuration
 * Validates all required environment variables at app startup
 */

import { z } from 'zod';

const envSchema = z.object({
  // Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.string().url('Invalid Supabase URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'Supabase anon key required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'Supabase service role key required'),

  // Notifications (optional)
  FONNTE_API_TOKEN: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  NOTIFICATION_FROM_EMAIL: z.string().email().optional(),

  // n8n webhooks (optional)
  N8N_WEBHOOK_URL: z.string().url().optional(),
  N8N_WEBHOOK_SECRET: z.string().optional(),

  // Application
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

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errors = result.error.errors
      .map(e => `  ${e.path.join('.')}: ${e.message}`)
      .join('\n');
    throw new Error(
      `Environment variable validation failed:\n${errors}`
    );
  }

  validatedEnv = result.data;
  return validatedEnv;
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

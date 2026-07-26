'use client';

import { createBrowserClient } from '@supabase/ssr';

/**
 * Browser Supabase client.
 *
 * Also runs during prerendering, so missing values fail the build rather than
 * the first page view. That is the right trade, but @supabase/ssr's own error
 * ("Your project's URL and API key are required") names neither variable, and
 * the failure people actually hit is a deploy with no environment configured.
 *
 * These are the public keys. The service-role key is validated separately in
 * src/lib/env.ts and must never reach this file.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    const missing = [
      !url && 'NEXT_PUBLIC_SUPABASE_URL',
      !anonKey && 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    ].filter(Boolean);

    throw new Error(
      `Missing ${missing.join(' and ')}. Set it in .env.local locally, or in ` +
        'the hosting platform environment settings — it is needed at build time ' +
        'because pages are prerendered.'
    );
  }

  return createBrowserClient(url, anonKey);
}

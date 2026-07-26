import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse } from '@/lib/api-helpers';
import { logger } from '@/lib/logger';

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      logger.warn('Logout error', { message: error.message });
      return errorResponse('AUTH_ERROR', error.message);
    }

    return jsonResponse({ message: 'Logged out' });
  } catch (e) {
    logger.error('Logout error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

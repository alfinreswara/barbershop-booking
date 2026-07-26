import { NextRequest } from 'next/server';
import { createServerSupabaseClient, createAdminClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse, handleError } from '@/lib/api-helpers';
import { loginSchema, validateRequest, type LoginInput } from '@/lib/validation';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = await validateRequest<LoginInput>(body, loginSchema);

    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      logger.warn('Login failed', { email, message: error?.message });
      return errorResponse('AUTH_ERROR', 'Email atau password salah', 401);
    }

    // Load profile; block inactive accounts
    const admin = createAdminClient();
    const { data: profile } = await admin
      .from('users')
      .select('id, auth_id, email, full_name, phone, role, is_active, avatar_url')
      .eq('auth_id', data.user.id)
      .maybeSingle();

    if (profile && profile.is_active === false) {
      await supabase.auth.signOut();
      return errorResponse('FORBIDDEN', 'Akun nonaktif. Hubungi admin.', 403);
    }

    logger.info('User logged in', {
      user_id: profile?.id ?? data.user.id,
      role: profile?.role,
    });

    return jsonResponse({
      user: data.user,
      profile: profile ?? null,
      session: data.session,
    });
  } catch (e) {
    logger.error('Login error', e);
    return handleError(e);
  }
}

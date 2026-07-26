import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse, handleError } from '@/lib/api-helpers';
import {
  registerSchema,
  validateRequest,
  type RegisterInput,
} from '@/lib/validation';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    // Support fullName alias from older frontend clients
    if (body && typeof body === 'object' && body.fullName && !body.full_name) {
      body.full_name = body.fullName;
    }

    const input = await validateRequest<RegisterInput>(body, registerSchema);
    const { email, password, full_name, phone } = input;

    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name, phone: phone || null },
      },
    });

    if (error) {
      logger.warn('Register auth error', { message: error.message, email });
      return errorResponse('AUTH_ERROR', error.message);
    }

    // Profile row is created by handle_new_user trigger; patch phone/name if provided
    if (data.user) {
      const updates: Record<string, string> = { full_name };
      if (phone) updates.phone = phone;

      const { error: profileError } = await supabase
        .from('users')
        .update(updates)
        .eq('auth_id', data.user.id);

      if (profileError) {
        logger.warn('Failed to patch user profile after register', {
          message: profileError.message,
          auth_id: data.user.id,
        });
      }
    }

    logger.info('User registered', { user_id: data.user?.id, email });
    return jsonResponse({ user: data.user }, 201);
  } catch (e) {
    logger.error('Register error', e);
    return handleError(e);
  }
}

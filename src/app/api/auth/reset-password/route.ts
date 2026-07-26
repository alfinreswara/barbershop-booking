import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse, handleError } from '@/lib/api-helpers';
import { validateRequest } from '@/lib/validation';
import { z } from 'zod';
import { logger } from '@/lib/logger';

// Session-based reset (user already landed from email link with session cookie)
const resetPasswordBodySchema = z.object({
  password: z.string().min(6, 'Password minimal 6 karakter'),
  // token kept optional for backward compat; Supabase session handles auth
  token: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { password } = await validateRequest<{ password: string; token?: string }>(
      body,
      resetPasswordBodySchema
    );

    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return errorResponse(
        'UNAUTHORIZED',
        'Sesi reset tidak valid atau sudah kedaluwarsa. Minta link baru.',
        401
      );
    }

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      logger.warn('Reset password failed', { message: error.message, user_id: user.id });
      return errorResponse('AUTH_ERROR', error.message);
    }

    logger.info('Password reset success', { user_id: user.id });
    return jsonResponse({ message: 'Password berhasil diubah' });
  } catch (e) {
    logger.error('Reset password error', e);
    return handleError(e);
  }
}

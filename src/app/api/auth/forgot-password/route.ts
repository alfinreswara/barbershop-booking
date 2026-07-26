import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse, handleError } from '@/lib/api-helpers';
import {
  forgotPasswordSchema,
  validateRequest,
} from '@/lib/validation';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email } = await validateRequest<{ email: string }>(body, forgotPasswordSchema);

    const supabase = await createServerSupabaseClient();

    // Derived from the request rather than an env default. A deployment that
    // forgets NEXT_PUBLIC_APP_URL used to mail every user a reset link pointing
    // at their own localhost — a silent failure nobody would notice until
    // someone actually forgot their password. The env var still wins when set,
    // so a proxied or custom canonical host stays correct.
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/+$/, '');

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${appUrl}/auth/reset-password`,
    });

    if (error) {
      logger.warn('Forgot password error', { message: error.message, email });
      // Don't leak whether email exists — still return generic success in production
      if (process.env.NODE_ENV === 'production') {
        return jsonResponse({
          message: 'Jika email terdaftar, link reset password telah dikirim',
        });
      }
      return errorResponse('AUTH_ERROR', error.message);
    }

    logger.info('Password reset email requested', { email });
    return jsonResponse({
      message: 'Jika email terdaftar, link reset password telah dikirim',
    });
  } catch (e) {
    return handleError(e, 'Forgot password');
  }
}

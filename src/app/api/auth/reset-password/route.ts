import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  try {
    const { password } = await request.json();

    if (!password || password.length < 6) {
      return errorResponse('VALIDATION_ERROR', 'Password minimal 6 karakter');
    }

    const supabase = await createServerSupabaseClient();

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      return errorResponse('AUTH_ERROR', error.message);
    }

    return jsonResponse({ message: 'Password berhasil diubah' });
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

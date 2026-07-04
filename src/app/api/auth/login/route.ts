import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return errorResponse('VALIDATION_ERROR', 'Email dan password wajib diisi');
    }

    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return errorResponse('AUTH_ERROR', 'Email atau password salah');
    }

    return jsonResponse({
      user: data.user,
      session: data.session,
    });
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

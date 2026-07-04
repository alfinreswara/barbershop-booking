import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  try {
    const { email, password, fullName, phone } = await request.json();

    if (!email || !password || !fullName) {
      return errorResponse('VALIDATION_ERROR', 'Email, password, dan nama lengkap wajib diisi');
    }

    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, phone },
      },
    });

    if (error) {
      return errorResponse('AUTH_ERROR', error.message);
    }

    // Update phone in users table if provided
    if (phone && data.user) {
      await supabase
        .from('users')
        .update({ phone, full_name: fullName })
        .eq('auth_id', data.user.id);
    }

    return jsonResponse({ user: data.user }, 201);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

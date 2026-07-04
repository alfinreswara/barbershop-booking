import { NextResponse } from 'next/server';
import { createServerSupabaseClient, createAdminClient } from './supabase/server';
import type { User, ApiResponse } from '@/types/database';

export function jsonResponse<T>(data: T, status = 200): NextResponse<ApiResponse<T>> {
  return NextResponse.json({ success: true, data, error: null }, { status });
}

export function errorResponse(code: string, message: string, status = 400): NextResponse<ApiResponse<null>> {
  return NextResponse.json(
    { success: false, data: null, error: { code, message } },
    { status }
  );
}

/** Get current authenticated user from Supabase Auth + our users table */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = await createServerSupabaseClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) return null;

  const { data } = await supabase
    .from('users')
    .select('*')
    .eq('auth_id', authUser.id)
    .single();

  return data as User | null;
}

/** Require authentication — returns user or sends 401 */
export async function requireAuth(): Promise<User | NextResponse> {
  const user = await getCurrentUser();
  if (!user) return errorResponse('UNAUTHORIZED', 'Login diperlukan', 401);
  return user;
}

/** Require specific role */
export async function requireRole(role: string | string[]): Promise<User | NextResponse> {
  const result = await requireAuth();
  if (result instanceof NextResponse) return result;
  const roles = Array.isArray(role) ? role : [role];
  if (!roles.includes(result.role)) {
    return errorResponse('FORBIDDEN', 'Akses ditolak', 403);
  }
  return result;
}

/** Format price to IDR */
export function formatPrice(price: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
}

/** Get admin supabase client (bypasses RLS) */
export function getAdminClient() {
  return createAdminClient();
}

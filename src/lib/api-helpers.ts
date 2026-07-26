import { NextResponse } from 'next/server';
import { createServerSupabaseClient, createAdminClient } from './supabase/server';
import type { User } from '@/types/database';
import type { ApiResponse } from '@/types/api';
import { createErrorResponse, createSuccessResponse } from './error-handler';
import { logger } from './logger';

/**
 * Response builders live in ./error-handler — re-exported here so the 26 existing
 * route imports keep working against a single implementation.
 */
export { handleError, createErrorResponse, createSuccessResponse, ErrorResponses } from './error-handler';

export function jsonResponse<T>(
  data: T,
  status = 200,
  meta?: ApiResponse<T>['meta']
): NextResponse<ApiResponse<T>> {
  return createSuccessResponse(data, status, meta);
}

export function errorResponse(
  code: string,
  message: string,
  status = 400,
  details?: Record<string, unknown>
): NextResponse<ApiResponse<null>> {
  return createErrorResponse(code, message, status, details);
}

/** Get current authenticated user from Supabase Auth + our users table */
export async function getCurrentUser(): Promise<User | null> {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user: authUser },
      error,
    } = await supabase.auth.getUser();

    if (error || !authUser) return null;

    // Profile row is keyed by auth_id (not users.id === auth.uid)
    const { data } = await supabase
      .from('users')
      .select('*')
      .eq('auth_id', authUser.id)
      .maybeSingle();

    return (data as User | null) ?? null;
  } catch (error) {
    logger.error('Failed to get current user', error);
    return null;
  }
}

/** Require authentication — returns user or 401 response */
export async function requireAuth(): Promise<User | NextResponse> {
  const user = await getCurrentUser();
  if (!user) return errorResponse('UNAUTHORIZED', 'Login diperlukan', 401);
  if (!user.is_active) return errorResponse('FORBIDDEN', 'Akun nonaktif', 403);
  return user;
}

/** Require specific role(s) */
export async function requireRole(role: string | string[]): Promise<User | NextResponse> {
  const result = await requireAuth();
  if (result instanceof NextResponse) return result;
  const roles = Array.isArray(role) ? role : [role];
  if (!roles.includes(result.role)) {
    return errorResponse('FORBIDDEN', 'Akses ditolak', 403);
  }
  return result;
}

/** Type guard: auth helper returned a user */
export function isUser(value: User | NextResponse): value is User {
  return !(value instanceof NextResponse);
}

/** Format price to IDR */
export function formatPrice(price: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(price);
}

/** Get admin supabase client (bypasses RLS) */
export function getAdminClient() {
  return createAdminClient();
}

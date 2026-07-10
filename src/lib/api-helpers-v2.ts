/**
 * Improved API helpers with better error handling
 * This replaces the legacy api-helpers.ts gradually
 */

import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from './supabase/server';
import { createErrorResponse, createSuccessResponse, handleError } from './error-handler';
import { validateRequest } from './validation';
import { logger } from './logger';
import { z } from 'zod';

/**
 * Get current authenticated user from request
 */
export async function getCurrentUser() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    // Fetch full user profile
    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    return profile || null;
  } catch (error) {
    logger.error('Failed to get current user', error);
    return null;
  }
}

/**
 * Require authentication and optionally check role
 */
export async function requireAuth(roles?: string[]) {
  const user = await getCurrentUser();

  if (!user) {
    return createErrorResponse('UNAUTHORIZED', 'Authentication required', 401);
  }

  if (roles && !roles.includes(user.role)) {
    return createErrorResponse('FORBIDDEN', 'Insufficient permissions', 403);
  }

  return user;
}

/**
 * Validate request body against schema and return parsed data
 */
export async function parseRequest<T>(
  request: NextRequest,
  schema: z.ZodSchema
): Promise<T | Response> {
  try {
    const body = await request.json();
    return await validateRequest<T>(body, schema);
  } catch (error) {
    return handleError(error);
  }
}

/**
 * Validate query parameters against schema
 */
export async function parseQuery<T>(
  request: NextRequest,
  schema: z.ZodSchema
): Promise<T | Response> {
  try {
    const { searchParams } = new URL(request.url);
    const query = Object.fromEntries(searchParams);
    return schema.parse(query) as T;
  } catch (error) {
    return handleError(error);
  }
}

/**
 * Wrap an async API handler with error handling
 */
export function withErrorHandling<T extends (...args: any[]) => Promise<Response>>(
  handler: T
): T {
  return (async (...args: any[]) => {
    try {
      return await handler(...args);
    } catch (error) {
      logger.error('API handler error', error);
      return handleError(error);
    }
  }) as T;
}

/**
 * Wrap an async handler that returns data
 */
export async function withDataHandling<T>(
  handler: () => Promise<T>
): Promise<Response> {
  try {
    const data = await handler();
    return createSuccessResponse(data);
  } catch (error) {
    logger.error('Data handler error', error);
    return handleError(error);
  }
}

/**
 * Centralized error handling utilities
 */

import { NextResponse } from 'next/server';
import type { ApiResponse } from '@/types/api';
import { ValidationError } from './validation';
import { logger } from './logger';

/**
 * Create a standardized error response
 */
export function createErrorResponse(
  code: string,
  message: string,
  statusCode: number = 400,
  details?: Record<string, unknown>
): NextResponse<ApiResponse<null>> {
  return NextResponse.json(
    {
      success: false,
      data: null,
      error: {
        code,
        message,
        details,
      },
    },
    { status: statusCode }
  );
}

/**
 * Handle common error types and return appropriate response.
 *
 * Logging lives here rather than in the routes so that expected 4xx outcomes
 * (bad input, conflicting slot) stay quiet. Only genuine 5xx are logged, at
 * ERROR with a stack; a caller that logs before delegating here turns every
 * rejected form submission into a stack trace and buries the real failures.
 *
 * @param context Route label used as the log prefix, e.g. 'bookings/create'.
 */
export function handleError(error: unknown, context?: string): NextResponse<ApiResponse<null>> {
  const label = context ? `${context}: ` : '';

  // Validation errors
  if (error instanceof ValidationError) {
    logger.debug(`${label}validation rejected`, { code: error.code, message: error.message });
    return createErrorResponse(error.code, error.message, 400, error.details);
  }

  // Zod errors (fallback — ValidationError should catch most)
  if (
    error instanceof Error &&
    (error.name === 'ZodError' || error.constructor?.name === 'ZodError')
  ) {
    const issues =
      (error as { issues?: Array<{ path: (string | number)[]; message: string }> }).issues ?? [];
    const details = issues.reduce(
      (acc, issue) => {
        acc[issue.path.join('.') || '_root'] = issue.message;
        return acc;
      },
      {} as Record<string, string>
    );
    logger.debug(`${label}zod rejected`, details);
    return createErrorResponse('VALIDATION_ERROR', 'Request validation failed', 400, details);
  }

  // Supabase / Postgres style errors
  if (error && typeof error === 'object' && 'code' in error) {
    const dbErr = error as { code?: string; message?: string };
    if (dbErr.code === '23P01' || dbErr.code === '23505') {
      // Expected under concurrency — two customers racing for one slot.
      logger.info(`${label}slot conflict rejected by constraint`, { db_code: dbErr.code });
      return createErrorResponse(
        'SLOT_NOT_AVAILABLE',
        'Slot waktu yang dipilih sudah tidak tersedia',
        409
      );
    }
  }

  if (error instanceof Error) {
    logger.error(`${label}unhandled API error`, error);
    return createErrorResponse(
      'INTERNAL_ERROR',
      process.env.NODE_ENV === 'development'
        ? error.message || 'Internal server error'
        : 'Terjadi kesalahan server',
      500
    );
  }

  logger.error(`${label}unknown API error`, error);
  return createErrorResponse('INTERNAL_ERROR', 'An unexpected error occurred', 500);
}

/**
 * Create a successful response
 */
export function createSuccessResponse<T>(
  data: T,
  statusCode: number = 200,
  meta?: ApiResponse<T>['meta']
): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      data,
      error: null,
      meta,
    },
    { status: statusCode }
  );
}

/**
 * Specific error response creators for common scenarios
 */
export const ErrorResponses = {
  unauthorized: () => createErrorResponse('UNAUTHORIZED', 'Authentication required', 401),

  forbidden: () => createErrorResponse('FORBIDDEN', 'You do not have permission', 403),

  notFound: (resource: string) =>
    createErrorResponse('NOT_FOUND', `${resource} not found`, 404),

  conflict: (message: string) => createErrorResponse('CONFLICT', message, 409),

  slotNotAvailable: () =>
    createErrorResponse(
      'SLOT_NOT_AVAILABLE',
      'The selected time slot is not available',
      409
    ),

  doubleBooking: () =>
    createErrorResponse(
      'DOUBLE_BOOKING',
      'Cannot book this slot - another booking exists at this time',
      409
    ),

  bookingLocked: () =>
    createErrorResponse(
      'BOOKING_LOCKED',
      'Cannot modify this booking - it has been locked',
      409
    ),

  invalidStatus: (current: string, attempted: string) =>
    createErrorResponse(
      'INVALID_STATUS_TRANSITION',
      `Cannot transition from ${current} to ${attempted}`,
      400
    ),
};

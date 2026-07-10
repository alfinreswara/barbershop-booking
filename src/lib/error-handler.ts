/**
 * Centralized error handling utilities
 */

import { NextResponse } from 'next/server';
import { ApiResponse, ApiError } from '@/types/api';
import { ValidationError } from './validation';

interface ErrorOptions {
  details?: Record<string, any>;
  statusCode?: number;
}

/**
 * Create a standardized error response
 */
export function createErrorResponse(
  code: string,
  message: string,
  statusCode: number = 400,
  details?: Record<string, any>
): NextResponse<ApiResponse> {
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
 * Handle common error types and return appropriate response
 */
export function handleError(error: unknown): NextResponse<ApiResponse> {
  // Validation errors
  if (error instanceof ValidationError) {
    return createErrorResponse(
      error.code,
      error.message,
      400,
      error.details
    );
  }

  // Zod errors (fallback)
  if (error instanceof Error && error.name === 'ZodError') {
    return createErrorResponse(
      'VALIDATION_ERROR',
      'Request validation failed',
      400,
      (error as any).errors
    );
  }

  // Database errors
  if (error instanceof Error && error.message.includes('database')) {
    console.error('[DB_ERROR]', error);
    return createErrorResponse(
      'DB_ERROR',
      'Database operation failed',
      500
    );
  }

  // Supabase specific errors
  if (error instanceof Error && error.message.includes('relation')) {
    console.error('[DB_ERROR]', error);
    return createErrorResponse(
      'DB_ERROR',
      'Database query error',
      500
    );
  }

  // Generic error
  if (error instanceof Error) {
    console.error('[ERROR]', error);
    return createErrorResponse(
      'INTERNAL_ERROR',
      error.message || 'Internal server error',
      500
    );
  }

  // Unknown error
  console.error('[UNKNOWN_ERROR]', error);
  return createErrorResponse(
    'INTERNAL_ERROR',
    'An unexpected error occurred',
    500
  );
}

/**
 * Create a successful response
 */
export function createSuccessResponse<T>(
  data: T,
  statusCode: number = 200,
  meta?: ApiResponse['meta']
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
  unauthorized: () =>
    createErrorResponse('UNAUTHORIZED', 'Authentication required', 401),

  forbidden: () =>
    createErrorResponse('FORBIDDEN', 'You do not have permission', 403),

  notFound: (resource: string) =>
    createErrorResponse('NOT_FOUND', `${resource} not found`, 404),

  conflict: (message: string) =>
    createErrorResponse('CONFLICT', message, 409),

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

/**
 * Request validation utilities (Zod 4 compatible)
 */

import { z } from 'zod';
import type { ApiError } from '@/types/api';

export class ValidationError extends Error implements ApiError {
  code = 'VALIDATION_ERROR';
  details: Record<string, unknown>;

  constructor(message: string, details: Record<string, unknown>) {
    super(message);
    this.name = 'ValidationError';
    this.details = details;
  }
}

function zodFieldErrors(error: z.ZodError): Record<string, string> {
  // Zod 4 uses `.issues` (`.errors` was removed)
  const issues = error.issues ?? [];
  return issues.reduce(
    (acc, err) => {
      const path = err.path.length ? err.path.join('.') : '_root';
      acc[path] = err.message;
      return acc;
    },
    {} as Record<string, string>
  );
}

/**
 * Validate request body against a Zod schema
 * @throws ValidationError if validation fails
 */
export async function validateRequest<T>(
  body: unknown,
  schema: z.ZodType<T>
): Promise<T> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new ValidationError('Request validation failed', zodFieldErrors(result.error));
  }
  return result.data;
}

/**
 * Validate query parameters against a Zod schema
 */
export async function validateQuery<T>(
  query: Record<string, string | string[] | undefined>,
  schema: z.ZodType<T>
): Promise<T> {
  const result = schema.safeParse(query);
  if (!result.success) {
    throw new ValidationError('Query validation failed', zodFieldErrors(result.error));
  }
  return result.data;
}

export * from './schemas';

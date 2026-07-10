/**
 * Request validation utilities
 */

import { z } from 'zod';
import { ApiError } from '@/types/api';

export class ValidationError extends Error implements ApiError {
  code = 'VALIDATION_ERROR';
  details: Record<string, any>;

  constructor(message: string, details: Record<string, any>) {
    super(message);
    this.details = details;
  }
}

/**
 * Validate request body against a Zod schema
 * @throws ValidationError if validation fails
 */
export async function validateRequest<T>(
  body: unknown,
  schema: z.ZodSchema
): Promise<T> {
  try {
    return schema.parse(body) as T;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const fieldErrors = error.errors.reduce(
        (acc, err) => {
          const path = err.path.join('.');
          acc[path] = err.message;
          return acc;
        },
        {} as Record<string, string>
      );
      throw new ValidationError('Request validation failed', fieldErrors);
    }
    throw error;
  }
}

/**
 * Validate query parameters against a Zod schema
 */
export async function validateQuery<T>(
  query: Record<string, string | string[]>,
  schema: z.ZodSchema
): Promise<T> {
  try {
    return schema.parse(query) as T;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const fieldErrors = error.errors.reduce(
        (acc, err) => {
          const path = err.path.join('.');
          acc[path] = err.message;
          return acc;
        },
        {} as Record<string, string>
      );
      throw new ValidationError('Query validation failed', fieldErrors);
    }
    throw error;
  }
}

export * from './schemas';

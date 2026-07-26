/**
 * Zod validation schemas for API requests
 */

import { z } from 'zod';

// Auth schemas
export const registerSchema = z.object({
  email: z.email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  full_name: z.string().min(1, 'Nama lengkap wajib diisi'),
  phone: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.email('Email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

/**
 * Self-service profile edits.
 *
 * Deliberately narrow: `role` and `is_active` are absent so they cannot be set
 * through this endpoint, mirroring the column grants in migration 004. Adding
 * a field here without widening those grants would fail at the database.
 */
export const updateProfileSchema = z.object({
  full_name: z.string().min(1, 'Nama lengkap wajib diisi').max(100),
  phone: z
    .string()
    .max(20)
    .regex(/^[0-9+\-\s()]*$/, 'Nomor telepon tidak valid')
    .optional()
    .nullable(),
  avatar_url: z.url().optional().or(z.string().length(0)),
});

export const forgotPasswordSchema = z.object({
  email: z.email('Email tidak valid'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
});

// Service schemas
export const createServiceSchema = z.object({
  name: z.string().min(1, 'Nama layanan wajib diisi').max(100),
  description: z.string().optional(),
  price: z.number().positive('Harga harus positif'),
  duration_min: z.number().positive('Durasi harus positif').int(),
  category: z.string().optional(),
  image_url: z.url().optional().or(z.string().length(0)),
});

export const updateServiceSchema = createServiceSchema.partial().extend({
  is_active: z.boolean().optional(),
});

// Barber schemas
// Seconds are optional: the form submits HH:MM but Postgres returns HH:MM:SS,
// so a schedule loaded from the DB and saved back must still validate.
const timeOfDay = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Format: HH:MM');

export const barberScheduleSchema = z.object({
  day_of_week: z.number().int().min(0).max(6),
  start_time: timeOfDay,
  end_time: timeOfDay,
  is_working: z.boolean(),
});

export const createBarberSchema = z.object({
  name: z.string().min(1, 'Nama barber wajib diisi').max(100),
  bio: z.string().optional(),
  specialities: z.array(z.string()).optional(),
  photo_url: z.url().optional().or(z.string().length(0)),
  schedules: z.array(barberScheduleSchema).optional(),
  // Email of an existing account to operate this barber. The route resolves it
  // to users.id, stores it as barbers.user_id, and promotes that account to the
  // `barber` role — without the link, /barber has no way to tell whose
  // schedule to show. Empty string unlinks.
  account_email: z.union([z.email('Email tidak valid'), z.literal('')]).optional(),
});

export const updateBarberSchema = createBarberSchema.partial().extend({
  is_active: z.boolean().optional(),
});

// Booking schemas
// Accept ISO datetimes with or without milliseconds; also allow offset forms.
const isoDateTime = z
  .string()
  .min(1, 'Waktu wajib diisi')
  .refine((v) => !Number.isNaN(Date.parse(v)), { message: 'Waktu tidak valid (ISO 8601)' });

export const createBookingSchema = z.object({
  barber_id: z.string().min(1, 'Barber ID wajib diisi'),
  // 'any' means auto-assign first available barber (handled in route)
  service_ids: z.array(z.string().min(1)).min(1, 'Minimal satu layanan harus dipilih'),
  start_time: isoDateTime,
  notes: z.string().max(1000).optional().nullable(),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
});

export const cancelBookingSchema = z.object({
  reason: z.string().max(500).optional().nullable(),
});

// Support both start_time and new_start_time (legacy clients)
export const rescheduleBookingSchema = z
  .object({
    start_time: isoDateTime.optional(),
    new_start_time: isoDateTime.optional(),
  })
  .refine((v) => !!(v.start_time || v.new_start_time), {
    message: 'start_time wajib diisi',
    path: ['start_time'],
  })
  .transform((v) => ({
    start_time: (v.start_time || v.new_start_time) as string,
  }));

// Review schemas
export const createReviewSchema = z.object({
  booking_id: z.string().min(1, 'Booking ID wajib diisi'),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
  photo_urls: z.array(z.url()).optional(),
});

// Query schemas
export const slotAvailabilitySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format: YYYY-MM-DD'),
  barber_id: z.string().optional(),
  service_ids: z.string().transform(s => s.split(',')).pipe(z.array(z.string().min(1))),
});

export const revenueReportSchema = z.object({
  from_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format: YYYY-MM-DD'),
  to_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format: YYYY-MM-DD'),
  groupBy: z.enum(['day', 'week', 'month']).default('day'),
  barber_id: z.string().optional(),
  service_id: z.string().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type CreateBarberInput = z.infer<typeof createBarberSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

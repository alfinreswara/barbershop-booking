/**
 * Zod validation schemas for API requests
 */

import { z } from 'zod';

// Auth schemas
export const registerSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  full_name: z.string().min(1, 'Nama lengkap wajib diisi'),
  phone: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Email tidak valid'),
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
  image_url: z.string().url().optional().or(z.string().length(0)),
});

export const updateServiceSchema = createServiceSchema.partial().extend({
  is_active: z.boolean().optional(),
});

// Barber schemas
export const barberScheduleSchema = z.object({
  day_of_week: z.number().int().min(0).max(6),
  start_time: z.string().regex(/^\d{2}:\d{2}$/, 'Format: HH:MM'),
  end_time: z.string().regex(/^\d{2}:\d{2}$/, 'Format: HH:MM'),
  is_working: z.boolean(),
});

export const createBarberSchema = z.object({
  name: z.string().min(1, 'Nama barber wajib diisi').max(100),
  bio: z.string().optional(),
  specialities: z.array(z.string()).optional(),
  schedules: z.array(barberScheduleSchema).optional(),
});

export const updateBarberSchema = createBarberSchema.partial().extend({
  is_active: z.boolean().optional(),
});

// Booking schemas
export const createBookingSchema = z.object({
  barber_id: z.string().min(1, 'Barber ID wajib diisi'),
  service_ids: z.array(z.string().min(1)).min(1, 'Minimal satu layanan harus dipilih'),
  start_time: z.string().datetime('Waktu tidak valid'),
  notes: z.string().optional(),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
});

export const cancelBookingSchema = z.object({
  reason: z.string().optional(),
});

export const rescheduleBookingSchema = z.object({
  start_time: z.string().datetime('Waktu tidak valid'),
});

// Review schemas
export const createReviewSchema = z.object({
  booking_id: z.string().min(1, 'Booking ID wajib diisi'),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
  photo_urls: z.array(z.string().url()).optional(),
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

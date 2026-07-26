/**
 * Booking slot conflict checks.
 * App-layer pre-check + DB EXCLUDE constraint (bookings_no_overlap) as final guard.
 */

import { createAdminClient } from '../supabase/server';
import { logger } from '../logger';

const ACTIVE_STATUSES = ['PENDING', 'CONFIRMED', 'IN_PROGRESS'] as const;

export type SlotAvailabilityResult = {
  available: boolean;
  reason?: string;
};

/**
 * True if two half-open intervals [aStart, aEnd) and [bStart, bEnd) overlap.
 */
export function rangesOverlap(
  aStart: Date | string | number,
  aEnd: Date | string | number,
  bStart: Date | string | number,
  bEnd: Date | string | number
): boolean {
  const as = new Date(aStart).getTime();
  const ae = new Date(aEnd).getTime();
  const bs = new Date(bStart).getTime();
  const be = new Date(bEnd).getTime();
  return as < be && bs < ae;
}

/**
 * Check whether a barber already has an active booking overlapping [startTime, endTime).
 * Optionally exclude a booking id (for reschedule).
 * Uses DB RPC when available; falls back to range query.
 */
export async function hasBookingOverlap(params: {
  barberId: string;
  startTime: string; // ISO
  endTime: string; // ISO
  excludeBookingId?: string;
  bufferMinutes?: number;
}): Promise<boolean> {
  const {
    barberId,
    startTime,
    endTime,
    excludeBookingId,
    bufferMinutes = 0,
  } = params;

  const admin = createAdminClient();

  // Expand window with buffer on both sides for app-layer check
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (bufferMinutes > 0) {
    start.setMinutes(start.getMinutes() - bufferMinutes);
    end.setMinutes(end.getMinutes() + bufferMinutes);
  }

  // Prefer RPC (accurate range overlap at DB)
  const { data: rpcResult, error: rpcError } = await admin.rpc('booking_has_overlap', {
    p_barber_id: barberId,
    p_start_time: start.toISOString(),
    p_end_time: end.toISOString(),
    p_exclude_booking_id: excludeBookingId ?? null,
  });

  if (!rpcError && typeof rpcResult === 'boolean') {
    return rpcResult;
  }

  if (rpcError) {
    logger.warn('booking_has_overlap RPC unavailable, using fallback query', {
      message: rpcError.message,
    });
  }

  // Fallback: fetch same-day active bookings and compare in JS
  const dayStart = new Date(start);
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayEnd = new Date(start);
  dayEnd.setUTCHours(23, 59, 59, 999);
  // Widen day window by 1 day to cover timezone edges
  dayStart.setUTCDate(dayStart.getUTCDate() - 1);
  dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

  let query = admin
    .from('bookings')
    .select('id, start_time, end_time')
    .eq('barber_id', barberId)
    .in('status', [...ACTIVE_STATUSES])
    .lt('start_time', dayEnd.toISOString())
    .gt('end_time', dayStart.toISOString());

  if (excludeBookingId) {
    query = query.neq('id', excludeBookingId);
  }

  const { data: existing, error } = await query;
  if (error) {
    logger.error('Error checking booking overlap', error);
    throw error;
  }

  return (existing || []).some((b) =>
    rangesOverlap(start, end, b.start_time, b.end_time)
  );
}

/**
 * Acquire a logical slot lock by verifying no overlap exists.
 * Returns true if the slot appears free (caller must still insert;
 * DB EXCLUDE is the final authority).
 */
export async function acquireSlotLock(
  barberId: string,
  startTime: string,
  endTime: string,
  options?: { excludeBookingId?: string; bufferMinutes?: number }
): Promise<boolean> {
  try {
    const conflict = await hasBookingOverlap({
      barberId,
      startTime,
      endTime,
      excludeBookingId: options?.excludeBookingId,
      bufferMinutes: options?.bufferMinutes ?? 0,
    });

    if (conflict) {
      logger.warn('Slot already booked', {
        barber_id: barberId,
        start_time: startTime,
        end_time: endTime,
      });
      return false;
    }

    return true;
  } catch (error) {
    logger.error('Failed to acquire slot lock', error);
    throw error;
  }
}

/**
 * Full availability check: time-off, weekly schedule, and booking conflicts.
 */
export async function isSlotAvailable(
  barberId: string,
  date: string, // YYYY-MM-DD
  startTime: string, // HH:MM
  endTime: string, // HH:MM
  bufferMinutes: number = 10
): Promise<SlotAvailabilityResult> {
  try {
    const admin = createAdminClient();

    // 1. Time off
    const { data: timeOff } = await admin
      .from('barber_time_off')
      .select('id')
      .eq('barber_id', barberId)
      .eq('date', date)
      .limit(1);

    if (timeOff && timeOff.length > 0) {
      return { available: false, reason: 'Barber tidak tersedia pada tanggal ini' };
    }

    // 2. Weekly schedule
    const dayOfWeek = new Date(`${date}T12:00:00`).getDay();
    const { data: schedule } = await admin
      .from('barber_schedules')
      .select('*')
      .eq('barber_id', barberId)
      .eq('day_of_week', dayOfWeek)
      .maybeSingle();

    if (!schedule || !schedule.is_working) {
      return { available: false, reason: 'Barber tidak bekerja di hari ini' };
    }

    if (startTime < schedule.start_time || endTime > schedule.end_time) {
      return { available: false, reason: 'Waktu diluar jam kerja barber' };
    }

    // 3. Booking conflicts (with buffer)
    const startIso = new Date(`${date}T${startTime}:00`).toISOString();
    const endIso = new Date(`${date}T${endTime}:00`).toISOString();

    const conflict = await hasBookingOverlap({
      barberId,
      startTime: startIso,
      endTime: endIso,
      bufferMinutes,
    });

    if (conflict) {
      return { available: false, reason: 'Ada booking lain pada waktu ini' };
    }

    return { available: true };
  } catch (error) {
    logger.error('Error checking slot availability', error);
    throw error;
  }
}

/**
 * Map Postgres unique/exclusion violation to a slot-conflict signal.
 * 23P01 = exclusion_violation, 23505 = unique_violation
 */
export function isSlotConflictDbError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '23P01' || error.code === '23505') return true;
  const msg = (error.message || '').toLowerCase();
  return msg.includes('bookings_no_overlap') || msg.includes('overlap') || msg.includes('exclude');
}

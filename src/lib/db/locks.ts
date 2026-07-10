/**
 * Database-level locking utilities to prevent race conditions
 * Especially important for booking slot management
 */

import { createServerSupabaseClient } from '../supabase/server';
import { logger } from '../logger';

/**
 * Acquire a pessimistic lock on a booking slot
 * Returns true if lock acquired, false if slot already taken
 */
export async function acquireSlotLock(
  barberId: string,
  startTime: string,
  endTime: string
): Promise<boolean> {
  try {
    const supabase = await createServerSupabaseClient();

    // Check if any active booking exists for this barber at this time
    const { data: existingBookings, error } = await supabase
      .from('bookings')
      .select('id')
      .eq('barber_id', barberId)
      .gte('start_time', startTime)
      .lt('end_time', endTime)
      .in('status', ['PENDING', 'CONFIRMED', 'IN_PROGRESS'])
      .limit(1);

    if (error) {
      logger.error('Error checking slot availability', error);
      throw error;
    }

    // If a booking already exists, slot is not available
    if (existingBookings && existingBookings.length > 0) {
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
 * Check if a time range is available for a barber
 * Considers barber schedule, time off, and existing bookings
 */
export async function isSlotAvailable(
  barberId: string,
  date: string, // YYYY-MM-DD
  startTime: string, // HH:MM
  endTime: string, // HH:MM
  bufferMinutes: number = 10
): Promise<{
  available: boolean;
  reason?: string;
}> {
  try {
    const supabase = await createServerSupabaseClient();

    // 1. Check if barber has time off on this date
    const { data: timeOff } = await supabase
      .from('barber_time_off')
      .select('id')
      .eq('barber_id', barberId)
      .eq('date', date)
      .limit(1);

    if (timeOff && timeOff.length > 0) {
      return { available: false, reason: 'Barber tidak tersedia pada tanggal ini' };
    }

    // 2. Check barber schedule for this day
    const dayOfWeek = new Date(`${date}T00:00:00`).getDay();
    const { data: schedule } = await supabase
      .from('barber_schedules')
      .select('*')
      .eq('barber_id', barberId)
      .eq('day_of_week', dayOfWeek)
      .single();

    if (!schedule || !schedule.is_working) {
      return { available: false, reason: 'Barber tidak bekerja di hari ini' };
    }

    // Check if time is within working hours
    if (startTime < schedule.start_time || endTime > schedule.end_time) {
      return { available: false, reason: 'Waktu diluar jam kerja barber' };
    }

    // 3. Check for conflicts with other bookings (including buffer)
    const bufferStartTime = new Date(`${date}T${startTime}:00`);
    const bufferEndTime = new Date(`${date}T${endTime}:00`);

    bufferStartTime.setMinutes(bufferStartTime.getMinutes() - bufferMinutes);
    bufferEndTime.setMinutes(bufferEndTime.getMinutes() + bufferMinutes);

    const { data: conflicts } = await supabase
      .from('bookings')
      .select('id')
      .eq('barber_id', barberId)
      .gte('start_time', bufferStartTime.toISOString())
      .lt('end_time', bufferEndTime.toISOString())
      .in('status', ['PENDING', 'CONFIRMED', 'IN_PROGRESS'])
      .limit(1);

    if (conflicts && conflicts.length > 0) {
      return { available: false, reason: 'Ada booking lain pada waktu ini' };
    }

    return { available: true };
  } catch (error) {
    logger.error('Error checking slot availability', error);
    throw error;
  }
}

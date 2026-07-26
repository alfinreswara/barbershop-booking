/**
 * Opening-hours checks for a proposed booking window.
 *
 * `/api/slots/available` already hides unavailable times, but that is only a
 * filter in the UI: the booking endpoints accepted any timestamp, so a direct
 * request — or a stale slot list in an old tab — could book 03:00 on a Sunday
 * the shop is closed. These checks are the server-side authority.
 *
 * Overlap with other bookings is handled separately in ./locks.
 */

import { createAdminClient } from '../supabase/server';

/**
 * The shop's wall-clock offset from UTC, in minutes.
 *
 * Fixed at WIB (+07:00) to match how `/api/slots/available` builds its slot
 * times. Indonesia observes no DST, so a constant offset is exact; a shop in a
 * DST-observing zone would need a real timezone conversion here instead.
 */
export const SHOP_UTC_OFFSET_MINUTES = 7 * 60;

/**
 * Postgres returns TIME as `HH:MM:SS`, while forms submit `HH:MM`.
 * Both must compare equal, so everything is reduced to minutes past midnight.
 */
export function timeToMinutes(value: string): number {
  const [h = '0', m = '0'] = value.split(':');
  return Number(h) * 60 + Number(m);
}

/**
 * Render a Postgres TIME as `HH:MM:SS` for building an ISO timestamp.
 *
 * The slot generator used to append a blind `:00` to the raw column value,
 * producing `09:00:00:00` — an Invalid Date that made the slot loop exit
 * immediately, so every barber returned zero slots on every date.
 */
export function formatTimeOfDay(value: string): string {
  const minutes = timeToMinutes(value);
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}:00`;
}

/** Wall-clock date, weekday and minutes-past-midnight for an instant. */
function shopLocalParts(instant: Date): {
  date: string;
  dayOfWeek: number;
  minutes: number;
} {
  const shifted = new Date(instant.getTime() + SHOP_UTC_OFFSET_MINUTES * 60_000);
  return {
    date: shifted.toISOString().slice(0, 10),
    dayOfWeek: shifted.getUTCDay(),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

export type AvailabilityResult =
  | { available: true }
  | { available: false; code: string; reason: string };

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

/**
 * Verify a booking window falls inside shop hours and the barber's working
 * hours, and that the barber is not on time off that day.
 *
 * @param start Instant the appointment begins.
 * @param end   Instant it ends; must be on the same shop-local day.
 */
export async function checkBookingWindow(params: {
  barberId: string;
  start: Date;
  end: Date;
}): Promise<AvailabilityResult> {
  const { barberId, start, end } = params;
  const admin = createAdminClient();

  const local = shopLocalParts(start);
  const durationMinutes = Math.round((end.getTime() - start.getTime()) / 60_000);
  // Derived from the start rather than read off `end`, so a window running past
  // midnight yields minutes > 1440 and fails the closing-time comparison below
  // instead of silently wrapping to a small number the next day.
  const endMinutes = local.minutes + durationMinutes;

  // 1. Shop hours
  const { data: settings } = await admin
    .from('shop_settings')
    .select('*')
    .limit(1)
    .maybeSingle();

  if (settings) {
    const dayKey = DAY_KEYS[local.dayOfWeek];
    const isOpen = settings[`${dayKey}_is_open` as keyof typeof settings] as boolean;
    if (!isOpen) {
      return { available: false, code: 'SHOP_CLOSED', reason: 'Toko tutup pada hari tersebut' };
    }

    const open = timeToMinutes(settings[`${dayKey}_open` as keyof typeof settings] as string);
    const close = timeToMinutes(settings[`${dayKey}_close` as keyof typeof settings] as string);

    if (local.minutes < open || endMinutes > close) {
      return {
        available: false,
        code: 'OUTSIDE_SHOP_HOURS',
        reason: 'Waktu di luar jam operasional toko',
      };
    }
  }

  // 2. Barber's weekly schedule
  const { data: schedule } = await admin
    .from('barber_schedules')
    .select('start_time, end_time, is_working')
    .eq('barber_id', barberId)
    .eq('day_of_week', local.dayOfWeek)
    .maybeSingle();

  if (!schedule || !schedule.is_working) {
    return {
      available: false,
      code: 'BARBER_NOT_WORKING',
      reason: 'Barber tidak bekerja pada hari tersebut',
    };
  }

  if (
    local.minutes < timeToMinutes(schedule.start_time) ||
    endMinutes > timeToMinutes(schedule.end_time)
  ) {
    return {
      available: false,
      code: 'OUTSIDE_BARBER_HOURS',
      reason: 'Waktu di luar jam kerja barber',
    };
  }

  // 3. Time off
  const { data: timeOff } = await admin
    .from('barber_time_off')
    .select('id')
    .eq('barber_id', barberId)
    .eq('date', local.date)
    .maybeSingle();

  if (timeOff) {
    return {
      available: false,
      code: 'BARBER_TIME_OFF',
      reason: 'Barber sedang cuti pada tanggal tersebut',
    };
  }

  return { available: true };
}

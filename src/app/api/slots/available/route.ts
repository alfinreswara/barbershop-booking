import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, getAdminClient, handleError } from '@/lib/api-helpers';
import { slotAvailabilitySchema, validateQuery } from '@/lib/validation';
import { rangesOverlap } from '@/lib/db/locks';
import { timeToMinutes } from '@/lib/db/availability';
import { logger } from '@/lib/logger';
import { addMinutes, parseISO, format, isBefore, isEqual } from 'date-fns';

/**
 * Normalise a Postgres TIME to `HH:MM:SS`.
 *
 * PostgREST returns TIME as `09:00:00`, but hand-edited rows can be `09:00`.
 * Appending a blind `:00` to build an ISO string produced `09:00:00:00`, which
 * parses as Invalid Date and silently yielded zero slots for every barber.
 * Normalising also keeps the string comparisons against shop hours honest —
 * `'09:00' > '09:00:00'` is false lexicographically, which is not the intent.
 */
function toTimeOfDay(value: string): string {
  const minutes = timeToMinutes(value);
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}:00`;
}

// GET /api/slots/available?date=2026-07-15&barber_id=uuid&service_ids=uuid1,uuid2
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = Object.fromEntries(searchParams.entries());
    const { date, barber_id: barberId, service_ids: serviceIds } = await validateQuery<{
      date: string;
      barber_id?: string;
      service_ids: string[];
    }>(query, slotAvailabilitySchema);

    const admin = getAdminClient();

    // 1. Services → total duration
    const { data: services, error: servicesError } = await admin
      .from('services')
      .select('*')
      .in('id', serviceIds)
      .eq('is_active', true);

    if (servicesError) {
      logger.error('slots: failed to load services', servicesError);
      return errorResponse('DB_ERROR', servicesError.message, 500);
    }
    if (!services || services.length === 0) {
      return errorResponse('NOT_FOUND', 'Layanan tidak ditemukan', 404);
    }

    const totalDuration = services.reduce((sum, s) => sum + s.duration_min, 0);

    // 2. Shop settings
    const { data: settings } = await admin.from('shop_settings').select('*').limit(1).maybeSingle();
    if (!settings) return errorResponse('NOT_FOUND', 'Pengaturan toko tidak ditemukan', 404);

    const bufferMin = settings.buffer_time_min || 10;

    // 3. Day of week
    // Use noon to avoid DST/timezone day-shift edge cases
    const requestedDate = parseISO(`${date}T12:00:00`);
    const dayOfWeek = requestedDate.getDay(); // 0=Sun

    const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
    const dayKey = dayKeys[dayOfWeek];
    const isShopOpen = settings[`${dayKey}_is_open` as keyof typeof settings] as boolean;

    if (!isShopOpen) {
      return jsonResponse({ date, slots: [], message: 'Toko tutup pada hari ini' });
    }

    const shopOpen = toTimeOfDay(settings[`${dayKey}_open` as keyof typeof settings] as string);
    const shopClose = toTimeOfDay(settings[`${dayKey}_close` as keyof typeof settings] as string);

    // 4. Barbers
    let barbersQuery = admin
      .from('barbers')
      .select('*, barber_schedules(*)')
      .eq('is_active', true);
    if (barberId) {
      barbersQuery = barbersQuery.eq('id', barberId);
    }
    const { data: barbers, error: barbersError } = await barbersQuery;
    if (barbersError) {
      logger.error('slots: failed to load barbers', barbersError);
      return errorResponse('DB_ERROR', barbersError.message, 500);
    }
    if (!barbers || barbers.length === 0) {
      return jsonResponse({ date, slots: [], total_duration: totalDuration });
    }

    // 5. Time-off
    const barberIds = barbers.map((b) => b.id);
    const { data: timeOffs } = await admin
      .from('barber_time_off')
      .select('barber_id')
      .in('barber_id', barberIds)
      .eq('date', date);

    const timeOffBarberIds = new Set((timeOffs || []).map((t) => t.barber_id));

    // 6. Existing active bookings for the day (overlap-safe window)
    // Use a wide window so timezone offsets don't drop edge bookings
    // Widened by a day on each side so a booking that starts late the previous
    // day, or ends early the next, still shows up in the overlap check.
    const windowStart = new Date(`${date}T00:00:00+07:00`);
    windowStart.setDate(windowStart.getDate() - 1);
    const windowEnd = new Date(`${date}T23:59:59+07:00`);
    windowEnd.setDate(windowEnd.getDate() + 1);

    const { data: existingBookings } = await admin
      .from('bookings')
      .select('id, barber_id, start_time, end_time, status')
      .in('barber_id', barberIds)
      .in('status', ['PENDING', 'CONFIRMED', 'IN_PROGRESS'])
      .lt('start_time', windowEnd.toISOString())
      .gt('end_time', windowStart.toISOString());

    // 7. Generate slots
    const now = new Date();
    const result = barbers
      .filter((b) => !timeOffBarberIds.has(b.id))
      .map((barber) => {
        const schedule = (barber.barber_schedules || []).find(
          (s: { day_of_week: number }) => s.day_of_week === dayOfWeek
        );
        if (!schedule || !schedule.is_working) {
          return { barber_id: barber.id, barber_name: barber.name, available_times: [] as string[] };
        }

        const scheduleStart = toTimeOfDay(schedule.start_time);
        const scheduleEnd = toTimeOfDay(schedule.end_time);
        const barberStart = scheduleStart > shopOpen ? scheduleStart : shopOpen;
        const barberEnd = scheduleEnd < shopClose ? scheduleEnd : shopClose;

        const slots: string[] = [];
        let current = parseISO(`${date}T${barberStart}+07:00`);
        const endLimit = parseISO(`${date}T${barberEnd}+07:00`);

        const barberBookings = (existingBookings || []).filter((b) => b.barber_id === barber.id);

        while (
          isBefore(addMinutes(current, totalDuration), endLimit) ||
          isEqual(addMinutes(current, totalDuration), endLimit)
        ) {
          const slotStart = current;
          const slotEnd = addMinutes(current, totalDuration);
          // Buffer expands the blocked window around existing bookings and the candidate slot
          const slotStartWithBuffer = addMinutes(slotStart, -bufferMin);
          const slotEndWithBuffer = addMinutes(slotEnd, bufferMin);

          if (!isBefore(slotStart, now)) {
            const hasConflict = barberBookings.some((booking) => {
              const bookStart = addMinutes(new Date(booking.start_time), -bufferMin);
              const bookEnd = addMinutes(new Date(booking.end_time), bufferMin);
              return rangesOverlap(slotStartWithBuffer, slotEndWithBuffer, bookStart, bookEnd);
            });

            if (!hasConflict) {
              slots.push(format(slotStart, 'HH:mm'));
            }
          }

          current = addMinutes(current, 30);
        }

        return {
          barber_id: barber.id,
          barber_name: barber.name,
          available_times: slots,
        };
      });

    return jsonResponse({ date, total_duration: totalDuration, slots: result });
  } catch (e) {
    return handleError(e, 'slots/available');
  }
}

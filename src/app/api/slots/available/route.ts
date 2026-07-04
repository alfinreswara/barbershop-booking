import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, getAdminClient } from '@/lib/api-helpers';
import { addMinutes, parseISO, format, isBefore, isEqual } from 'date-fns';

// GET /api/slots/available?date=2026-07-15&barber_id=uuid&service_ids=uuid1,uuid2
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date');
  const barberId = searchParams.get('barber_id');
  const serviceIds = searchParams.get('service_ids')?.split(',').filter(Boolean) || [];

  if (!date) return errorResponse('VALIDATION_ERROR', 'Parameter date wajib');
  if (serviceIds.length === 0) return errorResponse('VALIDATION_ERROR', 'Parameter service_ids wajib');

  const admin = getAdminClient();

  // 1. Get services to calculate total duration
  const { data: services } = await admin
    .from('services')
    .select('*')
    .in('id', serviceIds)
    .eq('is_active', true);

  if (!services || services.length === 0) {
    return errorResponse('NOT_FOUND', 'Layanan tidak ditemukan', 404);
  }

  const totalDuration = services.reduce((sum, s) => sum + s.duration_min, 0);

  // 2. Get shop settings
  const { data: settings } = await admin.from('shop_settings').select('*').limit(1).single();
  if (!settings) return errorResponse('NOT_FOUND', 'Pengaturan toko tidak ditemukan', 404);

  const bufferMin = settings.buffer_time_min || 10;

  // 3. Get day of week for requested date
  const requestedDate = parseISO(date);
  const dayOfWeek = requestedDate.getDay(); // 0=Sun

  // Check if shop is open on this day
  const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const dayKey = dayKeys[dayOfWeek];
  const isShopOpen = settings[`${dayKey}_is_open` as keyof typeof settings] as boolean;

  if (!isShopOpen) {
    return jsonResponse({ date, slots: [], message: 'Toko tutup pada hari ini' });
  }

  const shopOpen = settings[`${dayKey}_open` as keyof typeof settings] as string;
  const shopClose = settings[`${dayKey}_close` as keyof typeof settings] as string;

  // 4. Get barbers (specific or all active)
  let barbersQuery = admin.from('barbers').select('*, barber_schedules(*)').eq('is_active', true);
  if (barberId) {
    barbersQuery = barbersQuery.eq('id', barberId);
  }
  const { data: barbers } = await barbersQuery;
  if (!barbers || barbers.length === 0) {
    return jsonResponse({ date, slots: [] });
  }

  // 5. Get time-off for this date
  const barberIds = barbers.map((b) => b.id);
  const { data: timeOffs } = await admin
    .from('barber_time_off')
    .select('barber_id')
    .in('barber_id', barberIds)
    .eq('date', date);

  const timeOffBarberIds = new Set((timeOffs || []).map((t) => t.barber_id));

  // 6. Get existing bookings for this date
  const dateStart = `${date}T00:00:00+07:00`;
  const dateEnd = `${date}T23:59:59+07:00`;

  const { data: existingBookings } = await admin
    .from('bookings')
    .select('*')
    .in('barber_id', barberIds)
    .gte('start_time', dateStart)
    .lte('start_time', dateEnd)
    .not('status', 'in', '("CANCELLED","NO_SHOW")');

  // 7. Generate available slots per barber
  const now = new Date();
  const result = barbers
    .filter((b) => !timeOffBarberIds.has(b.id))
    .map((barber) => {
      // Get barber's schedule for this day
      const schedule = (barber.barber_schedules || []).find(
        (s: { day_of_week: number }) => s.day_of_week === dayOfWeek
      );
      if (!schedule || !schedule.is_working) {
        return { barber_id: barber.id, barber_name: barber.name, available_times: [] };
      }

      const barberStart = schedule.start_time > shopOpen ? schedule.start_time : shopOpen;
      const barberEnd = schedule.end_time < shopClose ? schedule.end_time : shopClose;

      // Generate 30-min interval slots
      const slots: string[] = [];
      const baseDate = `${date}T`;
      let current = parseISO(`${baseDate}${barberStart}:00+07:00`);
      const endLimit = parseISO(`${baseDate}${barberEnd}:00+07:00`);

      // Get barber's bookings
      const barberBookings = (existingBookings || []).filter((b) => b.barber_id === barber.id);

      while (isBefore(addMinutes(current, totalDuration), endLimit) || isEqual(addMinutes(current, totalDuration), endLimit)) {
        const slotStart = current;
        const slotEnd = addMinutes(current, totalDuration);
        const slotEndWithBuffer = addMinutes(slotEnd, bufferMin);

        // Check if slot is in the past
        if (!isBefore(slotStart, now)) {
          // Check conflicts with existing bookings
          const hasConflict = barberBookings.some((booking) => {
            const bookStart = new Date(booking.start_time);
            const bookEndWithBuffer = addMinutes(new Date(booking.end_time), bufferMin);
            return isBefore(slotStart, bookEndWithBuffer) && isBefore(bookStart, slotEndWithBuffer);
          });

          if (!hasConflict) {
            slots.push(format(slotStart, 'HH:mm'));
          }
        }

        current = addMinutes(current, 30); // 30-min intervals
      }

      return {
        barber_id: barber.id,
        barber_name: barber.name,
        available_times: slots,
      };
    });

  return jsonResponse({ date, total_duration: totalDuration, slots: result });
}

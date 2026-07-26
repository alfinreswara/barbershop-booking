import { NextRequest } from 'next/server';
import {
  jsonResponse,
  errorResponse,
  requireAuth,
  requireRole,
  getAdminClient,
  formatPrice,
  isUser,
  handleError,
} from '@/lib/api-helpers';
import {
  triggerN8nWebhook,
  notifyRecipient,
  notifyBarber,
  bookingConfirmedMessage,
  barberScheduleMessage,
} from '@/lib/notifications';
import {
  createBookingSchema,
  validateRequest,
  type CreateBookingInput,
} from '@/lib/validation';
import { acquireSlotLock, isSlotConflictDbError } from '@/lib/db/locks';
import { checkBookingWindow } from '@/lib/db/availability';
import { logBooking, logger } from '@/lib/logger';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

// POST /api/bookings — Create new booking (customer)
export async function POST(request: NextRequest) {
  const user = await requireAuth();
  if (!isUser(user)) return user;

  try {
    const body = await request.json();
    const input = await validateRequest<CreateBookingInput>(body, createBookingSchema);

    const { barber_id, service_ids, start_time, notes } = input;
    const admin = getAdminClient();

    // Resolve services
    const { data: services, error: servicesError } = await admin
      .from('services')
      .select('*')
      .in('id', service_ids)
      .eq('is_active', true);

    if (servicesError) {
      logger.error('Failed to load services for booking', servicesError);
      return errorResponse('DB_ERROR', servicesError.message, 500);
    }
    if (!services || services.length === 0) {
      return errorResponse('NOT_FOUND', 'Layanan tidak ditemukan', 404);
    }
    if (services.length !== service_ids.length) {
      return errorResponse(
        'VALIDATION_ERROR',
        'Beberapa layanan tidak ditemukan atau nonaktif',
        400
      );
    }

    const totalDuration = services.reduce((sum, s) => sum + s.duration_min, 0);
    const totalPrice = services.reduce((sum, s) => sum + Number(s.price), 0);

    const startDate = new Date(start_time);
    if (Number.isNaN(startDate.getTime())) {
      return errorResponse('VALIDATION_ERROR', 'start_time tidak valid');
    }
    if (startDate.getTime() <= Date.now()) {
      return errorResponse('VALIDATION_ERROR', 'Tidak bisa booking waktu yang sudah lewat');
    }

    const endDate = new Date(startDate.getTime() + totalDuration * 60 * 1000);

    // Buffer from shop settings (app-layer pre-check only; DB enforces exact range)
    const { data: settings } = await admin
      .from('shop_settings')
      .select('buffer_time_min')
      .limit(1)
      .maybeSingle();
    const bufferMinutes = settings?.buffer_time_min ?? 10;

    let barber: { id: string; name: string } | null = null;

    if (barber_id === 'any') {
      // Auto-assign: take the first active barber who is free for the whole
      // window. The DB constraint still arbitrates if two requests race for the
      // same person, so this only needs to be a good first guess.
      const { data: candidates, error: candidatesError } = await admin
        .from('barbers')
        .select('id, name')
        .eq('is_active', true)
        .order('name');

      if (candidatesError) {
        return errorResponse('DB_ERROR', candidatesError.message, 500);
      }

      for (const candidate of candidates || []) {
        const window = await checkBookingWindow({
          barberId: candidate.id,
          start: startDate,
          end: endDate,
        });
        if (!window.available) continue;

        const free = await acquireSlotLock(
          candidate.id,
          startDate.toISOString(),
          endDate.toISOString(),
          { bufferMinutes }
        );
        if (free) {
          barber = candidate;
          break;
        }
      }

      if (!barber) {
        return errorResponse(
          'SLOT_NOT_AVAILABLE',
          'Tidak ada barber yang tersedia pada waktu tersebut',
          409
        );
      }
    } else {
      const { data: found, error: barberError } = await admin
        .from('barbers')
        .select('id, name, is_active')
        .eq('id', barber_id)
        .maybeSingle();

      if (barberError) {
        return errorResponse('DB_ERROR', barberError.message, 500);
      }
      if (!found || !found.is_active) {
        return errorResponse('NOT_FOUND', 'Barber tidak ditemukan atau nonaktif', 404);
      }

      // Opening hours, working hours, time off. The slot list already hides
      // these, but the endpoint has to enforce them: a stale tab or a direct
      // request would otherwise book outside business hours entirely.
      const window = await checkBookingWindow({
        barberId: found.id,
        start: startDate,
        end: endDate,
      });
      if (!window.available) {
        return errorResponse(window.code, window.reason, 400);
      }

      // App-layer overlap pre-check (includes buffer)
      const slotFree = await acquireSlotLock(
        found.id,
        startDate.toISOString(),
        endDate.toISOString(),
        { bufferMinutes }
      );
      if (!slotFree) {
        return errorResponse(
          'SLOT_NOT_AVAILABLE',
          'Slot waktu yang dipilih sudah tidak tersedia',
          409
        );
      }

      barber = found;
    }

    // Booking number
    const { data: numberResult } = await admin.rpc('generate_booking_number');
    const bookingNumber =
      numberResult ||
      `BB-${format(startDate, 'yyyyMMdd')}-${String(Math.floor(Math.random() * 9999)).padStart(4, '0')}`;

    // Insert — DB EXCLUDE constraint is the final authority against races
    const { data: booking, error } = await admin
      .from('bookings')
      .insert({
        booking_number: bookingNumber,
        customer_id: user.id,
        barber_id: barber.id,
        start_time: startDate.toISOString(),
        end_time: endDate.toISOString(),
        status: 'PENDING',
        total_price: totalPrice,
        total_duration: totalDuration,
        notes: notes || null,
        reschedule_count: 0,
      })
      .select()
      .single();

    if (error) {
      if (isSlotConflictDbError(error)) {
        return errorResponse(
          'SLOT_NOT_AVAILABLE',
          'Slot waktu yang dipilih baru saja dipesan oleh pengguna lain',
          409
        );
      }
      logger.error('Create booking DB error', error);
      return errorResponse('DB_ERROR', error.message, 500);
    }

    // booking_services snapshot
    const bookingServices = services.map((s) => ({
      booking_id: booking.id,
      service_id: s.id,
      service_name: s.name,
      price: Number(s.price),
      duration: s.duration_min,
    }));
    const { error: bsError } = await admin.from('booking_services').insert(bookingServices);
    if (bsError) {
      // Compensate: cancel orphan booking so slot is freed
      logger.error('booking_services insert failed, rolling back booking', bsError, {
        booking_id: booking.id,
      });
      await admin.from('bookings').delete().eq('id', booking.id);
      return errorResponse('DB_ERROR', 'Gagal menyimpan detail layanan booking', 500);
    }

    logBooking.created(booking.id, {
      booking_number: bookingNumber,
      customer_id: user.id,
      barber_id: barber.id,
    });

    // Side effects — never fail the request if notifications break
    try {
      await triggerN8nWebhook('booking.created', {
        booking: {
          id: booking.id,
          booking_number: bookingNumber,
          customer: { name: user.full_name, phone: user.phone, email: user.email },
          barber: { name: barber.name },
          services: services.map((s) => s.name),
          start_time: startDate.toISOString(),
          end_time: endDate.toISOString(),
          total_price: totalPrice,
        },
      });
    } catch (e) {
      logger.warn('n8n webhook failed after booking create', { error: String(e) });
    }

    await notifyRecipient({
      bookingId: booking.id,
      recipient: user,
      type: 'booking_created',
      subject: `Booking ${bookingNumber} dikonfirmasi`,
      message: bookingConfirmedMessage({
        customerName: user.full_name,
        services: services.map((s) => s.name).join(', '),
        barberName: barber.name || 'Barber',
        date: format(startDate, 'dd MMMM yyyy', { locale: localeId }),
        time: format(startDate, 'HH:mm'),
        totalPrice: formatPrice(totalPrice),
        bookingNumber,
      }),
    });

    await notifyBarber({
      bookingId: booking.id,
      barberId: barber.id,
      type: 'barber_booking_created',
      subject: `Booking baru ${bookingNumber}`,
      message: barberScheduleMessage({
        barberName: barber.name || 'Barber',
        event: 'created',
        customerName: user.full_name,
        services: services.map((s) => s.name).join(', '),
        date: format(startDate, 'dd MMMM yyyy', { locale: localeId }),
        time: format(startDate, 'HH:mm'),
        bookingNumber,
      }),
    });

    return jsonResponse({ ...booking, services: bookingServices }, 201);
  } catch (e) {
    return handleError(e, 'Create booking');
  }
}

// GET /api/bookings — List all bookings (admin)
export async function GET(request: NextRequest) {
  const user = await requireRole('admin');
  if (!isUser(user)) return user;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(searchParams.get('per_page') || '20', 10) || 20));

  const admin = getAdminClient();
  let query = admin
    .from('bookings')
    .select(
      '*, users:customer_id(full_name, email, phone), barbers:barber_id(name), booking_services(*)',
      { count: 'exact' }
    )
    .order('start_time', { ascending: false })
    .range((page - 1) * perPage, page * perPage - 1);

  if (status && status !== 'all') {
    query = query.eq('status', status);
  }

  const { data, error, count } = await query;
  if (error) return errorResponse('DB_ERROR', error.message, 500);

  return jsonResponse(data, 200, {
    pagination: { page, per_page: perPage, total: count ?? 0 },
  });
}

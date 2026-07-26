import { NextRequest } from 'next/server';
import {
  jsonResponse,
  errorResponse,
  requireAuth,
  getAdminClient,
  isUser,
  handleError,
} from '@/lib/api-helpers';
import {
  triggerN8nWebhook,
  notifyRecipient,
  notifyBarber,
  bookingRescheduledMessage,
  barberScheduleMessage,
} from '@/lib/notifications';
import {
  rescheduleBookingSchema,
  validateRequest,
} from '@/lib/validation';
import { acquireSlotLock, isSlotConflictDbError } from '@/lib/db/locks';
import { checkBookingWindow } from '@/lib/db/availability';
import { logBooking, logger } from '@/lib/logger';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

// PATCH /api/bookings/:id/reschedule — Reschedule booking (customer, max 1x)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireAuth();
  if (!isUser(user)) return user;
  const { id } = await params;

  try {
    const body = await request.json();
    const { start_time: newStartTime } = await validateRequest<{ start_time: string }>(
      body,
      rescheduleBookingSchema
    );

    const admin = getAdminClient();
    const { data: booking, error: getError } = await admin
      .from('bookings')
      .select('*, users:customer_id(full_name, phone, email)')
      .eq('id', id)
      .single();

    if (getError || !booking) {
      return errorResponse('NOT_FOUND', 'Booking tidak ditemukan', 404);
    }

    if (user.role === 'customer' && booking.customer_id !== user.id) {
      return errorResponse('FORBIDDEN', 'Akses ditolak', 403);
    }

    if (booking.reschedule_count >= 1) {
      return errorResponse('RESCHEDULE_LIMIT', 'Reschedule hanya bisa dilakukan 1 kali');
    }

    if (!['PENDING', 'CONFIRMED'].includes(booking.status)) {
      return errorResponse('INVALID_STATUS', 'Booking tidak bisa direschedule');
    }

    const newStart = new Date(newStartTime);
    if (Number.isNaN(newStart.getTime())) {
      return errorResponse('VALIDATION_ERROR', 'Waktu baru tidak valid');
    }
    if (newStart.getTime() <= Date.now()) {
      return errorResponse('VALIDATION_ERROR', 'Tidak bisa reschedule ke waktu yang sudah lewat');
    }

    const newEnd = new Date(newStart.getTime() + booking.total_duration * 60 * 1000);

    const { data: settings } = await admin
      .from('shop_settings')
      .select('buffer_time_min')
      .limit(1)
      .maybeSingle();
    const bufferMinutes = settings?.buffer_time_min ?? 10;

    // Same authority as on create — rescheduling must not be a way around
    // opening hours.
    const window = await checkBookingWindow({
      barberId: booking.barber_id,
      start: newStart,
      end: newEnd,
    });
    if (!window.available) {
      return errorResponse(window.code, window.reason, 400);
    }

    const slotFree = await acquireSlotLock(
      booking.barber_id,
      newStart.toISOString(),
      newEnd.toISOString(),
      { excludeBookingId: id, bufferMinutes }
    );
    if (!slotFree) {
      return errorResponse('SLOT_NOT_AVAILABLE', 'Slot waktu baru sudah tidak tersedia', 409);
    }

    const { data, error } = await admin
      .from('bookings')
      .update({
        start_time: newStart.toISOString(),
        end_time: newEnd.toISOString(),
        reschedule_count: booking.reschedule_count + 1,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      if (isSlotConflictDbError(error)) {
        return errorResponse(
          'SLOT_NOT_AVAILABLE',
          'Slot waktu baru baru saja dipesan oleh pengguna lain',
          409
        );
      }
      return errorResponse('DB_ERROR', error.message, 500);
    }

    logBooking.statusChanged(id, booking.status, booking.status, {
      action: 'reschedule',
      new_start_time: newStart.toISOString(),
    });

    try {
      await triggerN8nWebhook('booking.rescheduled', {
        booking: {
          id,
          booking_number: booking.booking_number,
          new_start_time: newStart.toISOString(),
        },
      });
    } catch (e) {
      logger.warn('n8n webhook failed after reschedule', { error: String(e) });
    }

    const customer = booking.users as {
      full_name?: string;
      phone?: string;
      email?: string;
    } | null;

    if (customer) {
      await notifyRecipient({
        bookingId: id,
        recipient: { id: booking.customer_id, phone: customer.phone, email: customer.email },
        type: 'booking_rescheduled',
        subject: `Booking ${booking.booking_number} dijadwalkan ulang`,
        message: bookingRescheduledMessage({
          customerName: customer.full_name || 'Pelanggan',
          bookingNumber: booking.booking_number,
          newSchedule: format(newStart, 'dd MMMM yyyy HH:mm', { locale: localeId }),
        }),
      });
    }

    await notifyBarber({
      bookingId: id,
      barberId: booking.barber_id,
      type: 'barber_booking_rescheduled',
      subject: `Booking ${booking.booking_number} dipindah`,
      message: barberScheduleMessage({
        barberName: 'Barber',
        event: 'rescheduled',
        customerName: customer?.full_name || 'Pelanggan',
        date: format(newStart, 'dd MMMM yyyy', { locale: localeId }),
        time: format(newStart, 'HH:mm'),
        bookingNumber: booking.booking_number,
      }),
    });

    return jsonResponse(data);
  } catch (e) {
    return handleError(e, 'Reschedule booking');
  }
}

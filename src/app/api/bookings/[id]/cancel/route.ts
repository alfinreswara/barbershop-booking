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
  cancelBookingSchema,
  validateRequest,
  ValidationError,
} from '@/lib/validation';
import {
  triggerN8nWebhook,
  notifyRecipient,
  notifyBarber,
  bookingCancelledMessage,
  barberScheduleMessage,
} from '@/lib/notifications';
import { logBooking, logger } from '@/lib/logger';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

// PATCH /api/bookings/:id/cancel — Cancel booking (customer or admin)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireAuth();
  if (!isUser(user)) return user;
  const { id } = await params;

  try {
    let reason: string | null | undefined = null;
    try {
      const body = await request.json();
      const parsed = await validateRequest<{ reason?: string | null }>(body, cancelBookingSchema);
      reason = parsed.reason;
    } catch (e) {
      // Empty body is allowed for cancel
      if (e instanceof ValidationError) {
        return errorResponse(e.code, e.message, 400, e.details);
      }
      // JSON parse error on empty body → treat as no reason
      reason = null;
    }

    const admin = getAdminClient();
    const { data: booking, error: getError } = await admin
      .from('bookings')
      .select('*, users:customer_id(full_name, phone, email)')
      .eq('id', id)
      .single();

    if (getError || !booking) {
      return errorResponse('NOT_FOUND', 'Booking tidak ditemukan', 404);
    }

    // Ownership: customer can only cancel own booking
    if (user.role === 'customer' && booking.customer_id !== user.id) {
      return errorResponse('FORBIDDEN', 'Akses ditolak', 403);
    }

    // Barber cannot use this endpoint (use status endpoint)
    if (user.role === 'barber') {
      return errorResponse('FORBIDDEN', 'Barber tidak bisa membatalkan via endpoint ini', 403);
    }

    if (!['PENDING', 'CONFIRMED'].includes(booking.status)) {
      return errorResponse('INVALID_STATUS', 'Booking tidak bisa dibatalkan');
    }

    // Customers must cancel at least 2 hours before start
    if (user.role === 'customer') {
      const diffMs = new Date(booking.start_time).getTime() - Date.now();
      const twoHoursMs = 2 * 60 * 60 * 1000;
      if (diffMs < twoHoursMs) {
        return errorResponse('TOO_LATE', 'Pembatalan minimal 2 jam sebelum jadwal');
      }
    }

    const { data, error } = await admin
      .from('bookings')
      .update({
        status: 'CANCELLED',
        cancel_reason: reason || null,
        cancelled_by: user.id,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    logBooking.statusChanged(id, booking.status, 'CANCELLED', {
      cancelled_by: user.id,
      reason: reason || null,
    });

    try {
      await triggerN8nWebhook('booking.cancelled', {
        booking: {
          id,
          booking_number: booking.booking_number,
          reason: reason || null,
          cancelled_by: user.role,
        },
      });
    } catch (e) {
      logger.warn('n8n webhook failed after cancel', { error: String(e) });
    }

    const customer = booking.users as {
      full_name?: string;
      phone?: string;
      email?: string;
    } | null;

    // Only when an admin cancels — a customer cancelling their own booking does
    // not need to be told about it.
    if (user.role === 'admin' && customer) {
      await notifyRecipient({
        bookingId: id,
        recipient: { id: booking.customer_id, phone: customer.phone, email: customer.email },
        type: 'booking_cancelled_by_admin',
        subject: `Booking ${booking.booking_number} dibatalkan`,
        message: bookingCancelledMessage({
          customerName: customer.full_name || 'Pelanggan',
          bookingNumber: booking.booking_number,
          reason: reason || 'Dibatalkan oleh admin',
        }),
      });
    }

    // The barber is told either way — a freed slot is news to them regardless
    // of who cancelled.
    const start = new Date(booking.start_time);
    await notifyBarber({
      bookingId: id,
      barberId: booking.barber_id,
      type: 'barber_booking_cancelled',
      subject: `Booking ${booking.booking_number} dibatalkan`,
      message: barberScheduleMessage({
        barberName: 'Barber',
        event: 'cancelled',
        customerName: customer?.full_name || 'Pelanggan',
        date: format(start, 'dd MMMM yyyy', { locale: localeId }),
        time: format(start, 'HH:mm'),
        bookingNumber: booking.booking_number,
      }),
    });

    return jsonResponse(data);
  } catch (e) {
    return handleError(e, 'Cancel booking');
  }
}

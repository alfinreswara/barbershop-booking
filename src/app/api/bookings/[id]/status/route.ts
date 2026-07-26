import { NextRequest } from 'next/server';
import {
  jsonResponse,
  errorResponse,
  requireRole,
  getAdminClient,
  isUser,
  handleError,
} from '@/lib/api-helpers';
import {
  updateBookingStatusSchema,
  validateRequest,
} from '@/lib/validation';
import {
  triggerN8nWebhook,
  notifyRecipient,
  bookingCancelledMessage,
  reviewRequestMessage,
} from '@/lib/notifications';
import { getAppUrl } from '@/lib/env';
import { logBooking, logger } from '@/lib/logger';

const VALID_TRANSITIONS: Record<string, string[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['IN_PROGRESS', 'CANCELLED', 'NO_SHOW'],
  IN_PROGRESS: ['COMPLETED'],
};

// PATCH /api/bookings/:id/status — Update status (admin or barber)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireRole(['admin', 'barber']);
  if (!isUser(user)) return user;
  const { id } = await params;

  try {
    const body = await request.json();
    const { status } = await validateRequest<{ status: string }>(body, updateBookingStatusSchema);

    // Barbers can only set IN_PROGRESS and COMPLETED
    if (user.role === 'barber' && !['IN_PROGRESS', 'COMPLETED'].includes(status)) {
      return errorResponse(
        'FORBIDDEN',
        'Barber hanya bisa mengubah ke IN_PROGRESS atau COMPLETED',
        403
      );
    }

    const admin = getAdminClient();

    const { data: booking, error: getError } = await admin
      .from('bookings')
      .select('*, users:customer_id(full_name, phone, email), barbers:barber_id(id, name, user_id)')
      .eq('id', id)
      .single();

    if (getError || !booking) {
      return errorResponse('NOT_FOUND', 'Booking tidak ditemukan', 404);
    }

    // Barber may only update their own bookings
    if (user.role === 'barber') {
      const barberRow = booking.barbers as { id?: string; user_id?: string } | null;
      if (!barberRow?.user_id || barberRow.user_id !== user.id) {
        return errorResponse('FORBIDDEN', 'Bukan booking barber ini', 403);
      }
    }

    if (!VALID_TRANSITIONS[booking.status]?.includes(status)) {
      return errorResponse(
        'INVALID_TRANSITION',
        `Tidak bisa mengubah dari ${booking.status} ke ${status}`
      );
    }

    const updateData: Record<string, unknown> = { status };
    if (status === 'CANCELLED') {
      updateData.cancelled_by = user.id;
    }

    const { data, error } = await admin
      .from('bookings')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    logBooking.statusChanged(id, booking.status, status, {
      actor_id: user.id,
      actor_role: user.role,
    });

    try {
      await triggerN8nWebhook(`booking.${status.toLowerCase()}`, {
        booking: { id, booking_number: booking.booking_number, status },
      });
    } catch (e) {
      logger.warn('n8n webhook failed after status change', { error: String(e) });
    }

    const customer = booking.users as {
      full_name?: string;
      phone?: string;
      email?: string;
    } | null;
    const barberName = (booking.barbers as { name?: string } | null)?.name;

    if (status === 'CANCELLED' && customer) {
      await notifyRecipient({
        bookingId: id,
        recipient: { id: booking.customer_id, phone: customer.phone, email: customer.email },
        type: 'booking_cancelled_by_admin',
        subject: `Booking ${booking.booking_number} dibatalkan`,
        message: bookingCancelledMessage({
          customerName: customer.full_name || 'Pelanggan',
          bookingNumber: booking.booking_number,
          reason: 'Dibatalkan oleh admin',
        }),
      });
    }

    // Ask for a review once the visit is done.
    if (status === 'COMPLETED' && customer) {
      await notifyRecipient({
        bookingId: id,
        recipient: { id: booking.customer_id, phone: customer.phone, email: customer.email },
        type: 'review_request',
        subject: 'Bagaimana pengalamanmu?',
        message: reviewRequestMessage({
          customerName: customer.full_name || 'Pelanggan',
          barberName: barberName || 'barber kami',
          reviewUrl: `${getAppUrl()}/dashboard`,
        }),
      });
    }

    return jsonResponse(data);
  } catch (e) {
    return handleError(e, 'Update booking status');
  }
}

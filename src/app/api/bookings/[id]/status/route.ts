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
  logNotification,
  sendWhatsApp,
  bookingCancelledMessage,
} from '@/lib/notifications';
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
      .select('*, users:customer_id(full_name, phone, email), barbers:barber_id(id, user_id)')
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

    if (status === 'CANCELLED' && customer?.phone) {
      try {
        const waResult = await sendWhatsApp(
          customer.phone,
          bookingCancelledMessage({
            customerName: customer.full_name || 'Pelanggan',
            bookingNumber: booking.booking_number,
            reason: 'Dibatalkan oleh admin',
          })
        );
        await logNotification({
          bookingId: id,
          recipientId: booking.customer_id,
          channel: 'whatsapp',
          type: 'booking_cancelled_by_admin',
          status: waResult.success ? 'sent' : 'failed',
        });
      } catch (e) {
        logger.warn('WhatsApp failed after status cancel', { error: String(e) });
      }
    }

    return jsonResponse(data);
  } catch (e) {
    logger.error('Update booking status error', e);
    return handleError(e);
  }
}

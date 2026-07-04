import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, requireRole, getAdminClient, formatPrice } from '@/lib/api-helpers';
import { triggerN8nWebhook, logNotification, sendWhatsApp, bookingCancelledMessage } from '@/lib/notifications';

// PATCH /api/bookings/:id/status — Update status (admin or barber)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireRole(['admin', 'barber']);
  if (user instanceof Response) return user;
  const { id } = await params;

  try {
    const { status } = await request.json();
    const validStatuses = ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];

    if (!validStatuses.includes(status)) {
      return errorResponse('VALIDATION_ERROR', `Status harus salah satu dari: ${validStatuses.join(', ')}`);
    }

    // Barbers can only set IN_PROGRESS and COMPLETED
    if (user.role === 'barber' && !['IN_PROGRESS', 'COMPLETED'].includes(status)) {
      return errorResponse('FORBIDDEN', 'Barber hanya bisa mengubah ke IN_PROGRESS atau COMPLETED', 403);
    }

    const admin = getAdminClient();

    const { data: booking, error: getError } = await admin
      .from('bookings')
      .select('*, users:customer_id(full_name, phone, email)')
      .eq('id', id)
      .single();

    if (getError || !booking) return errorResponse('NOT_FOUND', 'Booking tidak ditemukan', 404);

    // Validate state machine transitions
    const validTransitions: Record<string, string[]> = {
      PENDING: ['CONFIRMED', 'CANCELLED'],
      CONFIRMED: ['IN_PROGRESS', 'CANCELLED', 'NO_SHOW'],
      IN_PROGRESS: ['COMPLETED'],
    };

    if (!validTransitions[booking.status]?.includes(status)) {
      return errorResponse('INVALID_TRANSITION', `Tidak bisa mengubah dari ${booking.status} ke ${status}`);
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

    // Trigger webhook
    await triggerN8nWebhook(`booking.${status.toLowerCase()}`, {
      booking: { id, booking_number: booking.booking_number, status },
    });

    // If cancelled by admin, notify customer
    if (status === 'CANCELLED' && booking.users?.phone) {
      const waResult = await sendWhatsApp(
        booking.users.phone,
        bookingCancelledMessage({
          customerName: booking.users.full_name,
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
    }

    return jsonResponse(data);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

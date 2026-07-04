import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, requireAuth, getAdminClient } from '@/lib/api-helpers';
import { triggerN8nWebhook, sendWhatsApp, logNotification } from '@/lib/notifications';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

// PATCH /api/bookings/:id/reschedule — Reschedule booking (customer, max 1x)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireAuth();
  if (user instanceof Response) return user;
  const { id } = await params;

  try {
    const { new_start_time } = await request.json();
    if (!new_start_time) return errorResponse('VALIDATION_ERROR', 'new_start_time wajib diisi');

    const admin = getAdminClient();
    const { data: booking, error: getError } = await admin
      .from('bookings')
      .select('*, users:customer_id(full_name, phone)')
      .eq('id', id)
      .single();

    if (getError || !booking) return errorResponse('NOT_FOUND', 'Booking tidak ditemukan', 404);

    // Check ownership
    if (user.role === 'customer' && booking.customer_id !== user.id) {
      return errorResponse('FORBIDDEN', 'Akses ditolak', 403);
    }

    // Check reschedule limit
    if (booking.reschedule_count >= 1) {
      return errorResponse('RESCHEDULE_LIMIT', 'Reschedule hanya bisa dilakukan 1 kali');
    }

    if (!['PENDING', 'CONFIRMED'].includes(booking.status)) {
      return errorResponse('INVALID_STATUS', 'Booking tidak bisa direschedule');
    }

    const newStart = new Date(new_start_time);
    const newEnd = new Date(newStart.getTime() + booking.total_duration * 60 * 1000);

    // Check for conflicts
    const { data: settings } = await admin.from('shop_settings').select('buffer_time_min').limit(1).single();
    const bufferMs = (settings?.buffer_time_min || 10) * 60 * 1000;

    const dayStart = new Date(newStart);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(newStart);
    dayEnd.setHours(23, 59, 59, 999);

    const { data: existing } = await admin
      .from('bookings')
      .select('*')
      .eq('barber_id', booking.barber_id)
      .gte('start_time', dayStart.toISOString())
      .lte('start_time', dayEnd.toISOString())
      .not('status', 'in', '("CANCELLED","NO_SHOW")')
      .neq('id', id);

    const hasConflict = (existing || []).some((b) => {
      const bStart = new Date(b.start_time).getTime();
      const bEnd = new Date(b.end_time).getTime() + bufferMs;
      const myEnd = newEnd.getTime() + bufferMs;
      return newStart.getTime() < bEnd && bStart < myEnd;
    });

    if (hasConflict) {
      return errorResponse('SLOT_NOT_AVAILABLE', 'Slot waktu baru sudah tidak tersedia');
    }

    // Update booking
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
      if (error.code === '23505') {
        return errorResponse('SLOT_NOT_AVAILABLE', 'Slot waktu baru baru saja dipesan oleh pengguna lain', 400);
      }
      return errorResponse('DB_ERROR', error.message, 500);
    }

    // Trigger webhook + notification
    await triggerN8nWebhook('booking.rescheduled', {
      booking: { id, booking_number: booking.booking_number, new_start_time: newStart.toISOString() },
    });

    if (booking.users?.phone) {
      const waResult = await sendWhatsApp(
        booking.users.phone,
        `📅 Booking Direschedule\n\nHalo ${booking.users.full_name}, booking ${booking.booking_number} berhasil direschedule.\n\nJadwal baru: ${format(newStart, 'dd MMMM yyyy HH:mm', { locale: localeId })}\n\nSampai jumpa! 💈`
      );
      await logNotification({
        bookingId: id,
        recipientId: booking.customer_id,
        channel: 'whatsapp',
        type: 'booking_rescheduled',
        status: waResult.success ? 'sent' : 'failed',
      });
    }

    return jsonResponse(data);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

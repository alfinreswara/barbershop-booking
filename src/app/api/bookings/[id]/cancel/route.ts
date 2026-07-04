import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, requireAuth, getAdminClient } from '@/lib/api-helpers';

// PATCH /api/bookings/:id/cancel — Cancel booking (customer or admin)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireAuth();
  if (user instanceof Response) return user;
  const { id } = await params;

  try {
    const { reason } = await request.json();

    const admin = getAdminClient();
    const { data: booking, error: getError } = await admin
      .from('bookings')
      .select('*')
      .eq('id', id)
      .single();

    if (getError || !booking) return errorResponse('NOT_FOUND', 'Booking tidak ditemukan', 404);

    // Check ownership (customer can only cancel their own)
    if (user.role === 'customer' && booking.customer_id !== user.id) {
      return errorResponse('FORBIDDEN', 'Akses ditolak', 403);
    }

    // Check status
    if (!['PENDING', 'CONFIRMED'].includes(booking.status)) {
      return errorResponse('INVALID_STATUS', 'Booking tidak bisa dibatalkan');
    }

    // Check 2 hour minimum (for customers only)
    if (user.role === 'customer') {
      const now = new Date();
      const startTime = new Date(booking.start_time);
      const diffMs = startTime.getTime() - now.getTime();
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
    return jsonResponse(data);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

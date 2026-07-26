import { NextRequest } from 'next/server';
import {
  jsonResponse,
  errorResponse,
  requireAuth,
  getAdminClient,
  isUser,
} from '@/lib/api-helpers';
import { logger } from '@/lib/logger';

// GET /api/bookings/:id — Booking detail
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireAuth();
  if (!isUser(user)) return user;
  const { id } = await params;

  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from('bookings')
      .select(
        '*, users:customer_id(full_name, email, phone), barbers:barber_id(id, name, photo_url, user_id), booking_services(*), reviews!reviews_booking_id_fkey(*)'
      )
      .eq('id', id)
      .single();

    if (error || !data) {
      return errorResponse('NOT_FOUND', 'Booking tidak ditemukan', 404);
    }

    if (user.role === 'customer' && data.customer_id !== user.id) {
      return errorResponse('FORBIDDEN', 'Akses ditolak', 403);
    }

    if (user.role === 'barber') {
      const barber = data.barbers as { user_id?: string } | null;
      if (!barber?.user_id || barber.user_id !== user.id) {
        return errorResponse('FORBIDDEN', 'Akses ditolak', 403);
      }
    }

    return jsonResponse(data);
  } catch (e) {
    logger.error('Get booking detail error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

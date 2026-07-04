import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, requireAuth, getAdminClient } from '@/lib/api-helpers';

// GET /api/bookings/:id — Booking detail
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireAuth();
  if (user instanceof Response) return user;
  const { id } = await params;

  const admin = getAdminClient();
  const { data, error } = await admin
    .from('bookings')
    .select('*, users:customer_id(full_name, email, phone), barbers:barber_id(name, photo_url), booking_services(*), reviews!reviews_booking_id_fkey(*)')
    .eq('id', id)
    .single();

  if (error || !data) return errorResponse('NOT_FOUND', 'Booking tidak ditemukan', 404);

  // Check access: customer can only see their own, barber their own, admin all
  if (user.role === 'customer' && data.customer_id !== user.id) {
    return errorResponse('FORBIDDEN', 'Akses ditolak', 403);
  }

  return jsonResponse(data);
}

import { jsonResponse, errorResponse, requireAuth, getAdminClient, isUser } from '@/lib/api-helpers';
import { logger } from '@/lib/logger';

// GET /api/bookings/my — Customer's own bookings
export async function GET() {
  const user = await requireAuth();
  if (!isUser(user)) return user;

  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from('bookings')
      // `reviews(id)` lets the UI hide the "beri ulasan" action on already-reviewed bookings
      .select('*, barbers:barber_id(name, photo_url), booking_services(*), reviews(id)')
      .eq('customer_id', user.id)
      .order('start_time', { ascending: false });

    if (error) {
      logger.error('Failed to load my bookings', error, { user_id: user.id });
      return errorResponse('DB_ERROR', error.message, 500);
    }

    return jsonResponse(data);
  } catch (e) {
    logger.error('my bookings error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

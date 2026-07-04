import { jsonResponse, errorResponse, requireAuth, getAdminClient } from '@/lib/api-helpers';

// GET /api/bookings/my — Customer's own bookings
export async function GET() {
  const user = await requireAuth();
  if (user instanceof Response) return user;

  const admin = getAdminClient();
  const { data, error } = await admin
    .from('bookings')
    .select('*, barbers:barber_id(name, photo_url), booking_services(*)')
    .eq('customer_id', user.id)
    .order('start_time', { ascending: false });

  if (error) return errorResponse('DB_ERROR', error.message, 500);
  return jsonResponse(data);
}

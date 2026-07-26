import { NextRequest } from 'next/server';
import {
  jsonResponse,
  errorResponse,
  requireRole,
  getAdminClient,
  isUser,
  handleError,
} from '@/lib/api-helpers';

/**
 * GET /api/bookings/assigned — bookings assigned to the signed-in barber.
 *
 * Distinct from /api/bookings/my, which filters on `customer_id`: a barber
 * calling that endpoint gets the appointments they booked as a customer, not
 * the ones they are due to cut. Admins may pass ?barber_id= to inspect someone
 * else's day.
 */
export async function GET(request: NextRequest) {
  const user = await requireRole(['barber', 'admin']);
  if (!isUser(user)) return user;

  try {
    const admin = getAdminClient();
    const { searchParams } = new URL(request.url);
    const requested = searchParams.get('barber_id');

    let barberId: string | null = null;

    if (requested && user.role === 'admin') {
      barberId = requested;
    } else {
      const { data: barber } = await admin
        .from('barbers')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!barber) {
        return errorResponse(
          'BARBER_NOT_LINKED',
          'Akun ini belum terhubung ke data barber mana pun. Minta admin menghubungkannya di menu Barber.',
          404
        );
      }
      barberId = barber.id;
    }

    const { data, error } = await admin
      .from('bookings')
      .select(
        '*, users:customer_id(full_name, email, phone, avatar_url), barbers:barber_id(name, photo_url), booking_services(*)'
      )
      .eq('barber_id', barberId)
      .order('start_time', { ascending: true });

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data);
  } catch (e) {
    return handleError(e, 'Assigned bookings');
  }
}

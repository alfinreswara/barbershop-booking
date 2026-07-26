import {
  jsonResponse,
  errorResponse,
  requireRole,
  getAdminClient,
  isUser,
} from '@/lib/api-helpers';
import { logger } from '@/lib/logger';

// GET /api/admin/dashboard — Dashboard stats (admin)
export async function GET() {
  const user = await requireRole('admin');
  if (!isUser(user)) return user;

  try {
    const admin = getAdminClient();

    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    // Prefer scoped queries over loading entire table
    const [
      { data: todayRows, error: todayError },
      { count: pendingCount, error: pendingError },
      { count: customerCount, error: customerError },
      { count: totalBookings, error: totalError },
      { data: recentBookings, error: recentError },
    ] = await Promise.all([
      admin
        .from('bookings')
        .select('id, status, total_price, start_time')
        .gte('start_time', todayStart.toISOString())
        .lte('start_time', todayEnd.toISOString())
        .neq('status', 'CANCELLED'),
      admin
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .in('status', ['PENDING', 'CONFIRMED']),
      admin
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'customer')
        .eq('is_active', true),
      admin.from('bookings').select('id', { count: 'exact', head: true }),
      admin
        .from('bookings')
        .select('*, users:customer_id(full_name), barbers:barber_id(name)')
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    if (todayError || pendingError || customerError || totalError || recentError) {
      const msg =
        todayError?.message ||
        pendingError?.message ||
        customerError?.message ||
        totalError?.message ||
        recentError?.message ||
        'Query failed';
      logger.error('Admin dashboard query error', { message: msg });
      return errorResponse('DB_ERROR', msg, 500);
    }

    const todayBookings = todayRows || [];
    const todayRevenue = todayBookings
      .filter((b) => b.status === 'COMPLETED')
      .reduce((sum, b) => sum + Number(b.total_price), 0);
    const completedToday = todayBookings.filter((b) => b.status === 'COMPLETED').length;

    return jsonResponse({
      todayBookings: todayBookings.length,
      todayRevenue,
      pendingBookings: pendingCount ?? 0,
      completedToday,
      totalCustomers: customerCount ?? 0,
      totalBookings: totalBookings ?? 0,
      recentBookings: recentBookings || [],
    });
  } catch (e) {
    logger.error('Admin dashboard error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

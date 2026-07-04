import { jsonResponse, errorResponse, requireRole, getAdminClient } from '@/lib/api-helpers';

// GET /api/admin/dashboard — Dashboard stats (admin)
export async function GET() {
  const user = await requireRole('admin');
  if (user instanceof Response) return user;

  const admin = getAdminClient();

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  // Get all bookings (for stats)
  const { data: allBookings } = await admin.from('bookings').select('id, customer_id, status, start_time, total_price');

  const bookings = allBookings || [];

  const todayBookings = bookings.filter(
    (b) => new Date(b.start_time) >= todayStart && new Date(b.start_time) <= todayEnd && b.status !== 'CANCELLED'
  );

  const todayRevenue = todayBookings
    .filter((b) => b.status === 'COMPLETED')
    .reduce((sum, b) => sum + Number(b.total_price), 0);

  const pendingBookings = bookings.filter(
    (b) => b.status === 'PENDING' || b.status === 'CONFIRMED'
  ).length;

  const completedToday = todayBookings.filter((b) => b.status === 'COMPLETED').length;

  const uniqueCustomers = new Set(bookings.map((b) => b.customer_id));

  // Recent bookings (last 10)
  const { data: recentBookings } = await admin
    .from('bookings')
    .select('*, users:customer_id(full_name), barbers:barber_id(name)')
    .order('created_at', { ascending: false })
    .limit(10);

  return jsonResponse({
    todayBookings: todayBookings.length,
    todayRevenue,
    pendingBookings,
    completedToday,
    totalCustomers: uniqueCustomers.size,
    totalBookings: bookings.length,
    recentBookings: recentBookings || [],
  });
}

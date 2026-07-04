import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, requireRole, getAdminClient } from '@/lib/api-helpers';
import { format, subDays, subWeeks, subMonths, eachDayOfInterval, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';

// GET /api/admin/reports/revenue?period=daily|weekly|monthly&barber_id=&service_id=&from=&to=
export async function GET(request: NextRequest) {
  const user = await requireRole('admin');
  if (user instanceof Response) return user;

  const { searchParams } = new URL(request.url);
  const period = searchParams.get('period') || 'daily';
  const barberId = searchParams.get('barber_id');
  const fromDate = searchParams.get('from');
  const toDate = searchParams.get('to');

  const admin = getAdminClient();

  // Default date range
  const now = new Date();
  let from: Date, to: Date;

  if (fromDate && toDate) {
    from = new Date(fromDate);
    to = new Date(toDate);
  } else if (period === 'daily') {
    from = subDays(now, 30);
    to = now;
  } else if (period === 'weekly') {
    from = subWeeks(now, 12);
    to = now;
  } else {
    from = subMonths(now, 12);
    to = now;
  }

  // Get completed bookings in range
  let query = admin
    .from('bookings')
    .select('*, booking_services(service_id, service_name, price)')
    .eq('status', 'COMPLETED')
    .gte('start_time', from.toISOString())
    .lte('start_time', to.toISOString());

  if (barberId) {
    query = query.eq('barber_id', barberId);
  }

  const { data: bookings, error } = await query;
  if (error) return errorResponse('DB_ERROR', error.message, 500);

  const items = bookings || [];

  // Group by period
  const grouped: Record<string, { date: string; revenue: number; bookings: number }> = {};

  for (const b of items) {
    const d = new Date(b.start_time);
    let key: string;

    if (period === 'daily') {
      key = format(d, 'yyyy-MM-dd');
    } else if (period === 'weekly') {
      const ws = startOfWeek(d, { weekStartsOn: 1 });
      key = format(ws, 'yyyy-MM-dd');
    } else {
      key = format(d, 'yyyy-MM');
    }

    if (!grouped[key]) grouped[key] = { date: key, revenue: 0, bookings: 0 };
    grouped[key].revenue += Number(b.total_price);
    grouped[key].bookings += 1;
  }

  // Top services
  const serviceRevenue: Record<string, { name: string; revenue: number; count: number }> = {};
  for (const b of items) {
    for (const bs of (b.booking_services || [])) {
      const name = bs.service_name;
      if (!serviceRevenue[name]) serviceRevenue[name] = { name, revenue: 0, count: 0 };
      serviceRevenue[name].revenue += Number(bs.price);
      serviceRevenue[name].count += 1;
    }
  }

  // Top barbers
  const barberRevenue: Record<string, { barber_id: string; revenue: number; count: number }> = {};
  for (const b of items) {
    if (!barberRevenue[b.barber_id]) barberRevenue[b.barber_id] = { barber_id: b.barber_id, revenue: 0, count: 0 };
    barberRevenue[b.barber_id].revenue += Number(b.total_price);
    barberRevenue[b.barber_id].count += 1;
  }

  // Get barber names
  const barberIds = Object.keys(barberRevenue);
  const { data: barbers } = await admin.from('barbers').select('id, name').in('id', barberIds);
  const barberMap = new Map((barbers || []).map((b) => [b.id, b.name]));

  const topBarbers = Object.values(barberRevenue)
    .map((br) => ({ ...br, name: barberMap.get(br.barber_id) || 'Unknown' }))
    .sort((a, b) => b.revenue - a.revenue);

  return jsonResponse({
    period,
    from: from.toISOString(),
    to: to.toISOString(),
    totalRevenue: items.reduce((sum, b) => sum + Number(b.total_price), 0),
    totalBookings: items.length,
    chartData: Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date)),
    topServices: Object.values(serviceRevenue).sort((a, b) => b.revenue - a.revenue),
    topBarbers,
  });
}

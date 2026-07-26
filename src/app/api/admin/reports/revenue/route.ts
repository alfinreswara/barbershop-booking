import { NextRequest } from 'next/server';
import {
  jsonResponse,
  errorResponse,
  requireRole,
  getAdminClient,
  isUser,
} from '@/lib/api-helpers';
import { logger } from '@/lib/logger';
import {
  format,
  subDays,
  subWeeks,
  subMonths,
  startOfWeek,
  parseISO,
  isValid,
} from 'date-fns';

// GET /api/admin/reports/revenue?period=daily|weekly|monthly&barber_id=&from=&to=
export async function GET(request: NextRequest) {
  const user = await requireRole('admin');
  if (!isUser(user)) return user;

  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || searchParams.get('groupBy') || 'daily';
    const barberId = searchParams.get('barber_id') || undefined;
    const fromDate = searchParams.get('from') || searchParams.get('from_date');
    const toDate = searchParams.get('to') || searchParams.get('to_date');

    if (!['daily', 'weekly', 'monthly', 'day', 'week', 'month'].includes(period)) {
      return errorResponse('VALIDATION_ERROR', 'period harus daily|weekly|monthly');
    }

    const normalizedPeriod =
      period === 'day' ? 'daily' : period === 'week' ? 'weekly' : period === 'month' ? 'monthly' : period;

    const admin = getAdminClient();
    const now = new Date();
    let from: Date;
    let to: Date;

    if (fromDate && toDate) {
      from = parseISO(fromDate);
      to = parseISO(toDate);
      if (!isValid(from) || !isValid(to)) {
        return errorResponse('VALIDATION_ERROR', 'Format from/to tidak valid (YYYY-MM-DD)');
      }
    } else if (normalizedPeriod === 'daily') {
      from = subDays(now, 30);
      to = now;
    } else if (normalizedPeriod === 'weekly') {
      from = subWeeks(now, 12);
      to = now;
    } else {
      from = subMonths(now, 12);
      to = now;
    }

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

    const grouped: Record<string, { date: string; revenue: number; bookings: number }> = {};

    for (const b of items) {
      const d = new Date(b.start_time);
      let key: string;

      if (normalizedPeriod === 'daily') {
        key = format(d, 'yyyy-MM-dd');
      } else if (normalizedPeriod === 'weekly') {
        const ws = startOfWeek(d, { weekStartsOn: 1 });
        key = format(ws, 'yyyy-MM-dd');
      } else {
        key = format(d, 'yyyy-MM');
      }

      if (!grouped[key]) grouped[key] = { date: key, revenue: 0, bookings: 0 };
      grouped[key].revenue += Number(b.total_price);
      grouped[key].bookings += 1;
    }

    const serviceRevenue: Record<string, { name: string; revenue: number; count: number }> = {};
    for (const b of items) {
      for (const bs of b.booking_services || []) {
        const name = bs.service_name;
        if (!serviceRevenue[name]) serviceRevenue[name] = { name, revenue: 0, count: 0 };
        serviceRevenue[name].revenue += Number(bs.price);
        serviceRevenue[name].count += 1;
      }
    }

    const barberRevenue: Record<
      string,
      { barber_id: string; revenue: number; count: number }
    > = {};
    for (const b of items) {
      if (!barberRevenue[b.barber_id]) {
        barberRevenue[b.barber_id] = { barber_id: b.barber_id, revenue: 0, count: 0 };
      }
      barberRevenue[b.barber_id].revenue += Number(b.total_price);
      barberRevenue[b.barber_id].count += 1;
    }

    const barberIds = Object.keys(barberRevenue);
    let barberMap = new Map<string, string>();
    if (barberIds.length > 0) {
      const { data: barbers } = await admin
        .from('barbers')
        .select('id, name')
        .in('id', barberIds);
      barberMap = new Map((barbers || []).map((b) => [b.id, b.name]));
    }

    const topBarbers = Object.values(barberRevenue)
      .map((br) => ({ ...br, name: barberMap.get(br.barber_id) || 'Unknown' }))
      .sort((a, b) => b.revenue - a.revenue);

    return jsonResponse({
      period: normalizedPeriod,
      from: from.toISOString(),
      to: to.toISOString(),
      totalRevenue: items.reduce((sum, b) => sum + Number(b.total_price), 0),
      totalBookings: items.length,
      chartData: Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date)),
      topServices: Object.values(serviceRevenue).sort((a, b) => b.revenue - a.revenue),
      topBarbers,
    });
  } catch (e) {
    logger.error('Revenue report error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

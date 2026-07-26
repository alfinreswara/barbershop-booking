import { NextRequest } from 'next/server';
import {
  errorResponse,
  requireRole,
  getAdminClient,
  isUser,
} from '@/lib/api-helpers';
import { logger } from '@/lib/logger';
import { format } from 'date-fns';

// GET /api/admin/export/bookings?format=csv&from=&to=&status=
export async function GET(request: NextRequest) {
  const user = await requireRole('admin');
  if (!isUser(user)) return user;

  try {
    const { searchParams } = new URL(request.url);
    const exportFormat = searchParams.get('format') || 'csv';
    const fromDate = searchParams.get('from');
    const toDate = searchParams.get('to');
    const status = searchParams.get('status');

    if (exportFormat !== 'csv') {
      return errorResponse('VALIDATION_ERROR', 'Hanya format csv yang didukung');
    }

    const admin = getAdminClient();

    let query = admin
      .from('bookings')
      .select(
        '*, users:customer_id(full_name, email, phone), barbers:barber_id(name), booking_services(service_name, price, duration)'
      )
      .order('start_time', { ascending: false })
      .limit(5000);

    if (fromDate) query = query.gte('start_time', fromDate);
    if (toDate) query = query.lte('start_time', toDate);
    if (status && status !== 'all') query = query.eq('status', status);

    const { data: bookings, error } = await query;
    if (error) return errorResponse('DB_ERROR', error.message, 500);

    const items = bookings || [];

    const headers = [
      'No Booking',
      'Pelanggan',
      'Email',
      'Telepon',
      'Barber',
      'Layanan',
      'Tanggal',
      'Jam',
      'Durasi (menit)',
      'Total Harga',
      'Status',
      'Dibuat',
    ];
    const rows = items.map((b) => [
      b.booking_number,
      (b.users as Record<string, string>)?.full_name || '',
      (b.users as Record<string, string>)?.email || '',
      (b.users as Record<string, string>)?.phone || '',
      (b.barbers as Record<string, string>)?.name || '',
      (b.booking_services || [])
        .map((bs: Record<string, string>) => bs.service_name)
        .join('; '),
      format(new Date(b.start_time), 'yyyy-MM-dd'),
      format(new Date(b.start_time), 'HH:mm'),
      b.total_duration,
      b.total_price,
      b.status,
      format(new Date(b.created_at), 'yyyy-MM-dd HH:mm'),
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((row) =>
        row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

    const filename = `bookings-export-${format(new Date(), 'yyyyMMdd-HHmmss')}.csv`;

    logger.info('Bookings exported', { count: items.length, by: user.id });

    return new Response(csvContent, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (e) {
    logger.error('Export bookings error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

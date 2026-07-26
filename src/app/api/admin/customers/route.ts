import { NextRequest } from 'next/server';
import {
  jsonResponse,
  errorResponse,
  requireRole,
  getAdminClient,
  isUser,
} from '@/lib/api-helpers';
import { logger } from '@/lib/logger';

// GET /api/admin/customers — List customers with booking history (admin)
export async function GET(request: NextRequest) {
  const user = await requireRole('admin');
  if (!isUser(user)) return user;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim() || '';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const perPage = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get('per_page') || '20', 10) || 20)
    );

    const admin = getAdminClient();

    let query = admin
      .from('users')
      .select('*', { count: 'exact' })
      .eq('role', 'customer')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .range((page - 1) * perPage, page * perPage - 1);

    if (search) {
      // Escape commas/periods that break PostgREST or() syntax
      const safe = search.replace(/[%_,]/g, ' ').slice(0, 100);
      query = query.or(
        `full_name.ilike.%${safe}%,email.ilike.%${safe}%,phone.ilike.%${safe}%`
      );
    }

    const { data: customers, error, count } = await query;
    if (error) return errorResponse('DB_ERROR', error.message, 500);

    const customerIds = (customers || []).map((c) => c.id);
    const statsMap: Record<
      string,
      { total_bookings: number; total_spend: number; completed: number }
    > = {};

    if (customerIds.length > 0) {
      const { data: bookings, error: bookingsError } = await admin
        .from('bookings')
        .select('customer_id, total_price, status')
        .in('customer_id', customerIds);

      if (bookingsError) {
        logger.warn('Customer stats query failed', { message: bookingsError.message });
      }

      for (const b of bookings || []) {
        if (!statsMap[b.customer_id]) {
          statsMap[b.customer_id] = { total_bookings: 0, total_spend: 0, completed: 0 };
        }
        statsMap[b.customer_id].total_bookings += 1;
        if (b.status === 'COMPLETED') {
          statsMap[b.customer_id].completed += 1;
          statsMap[b.customer_id].total_spend += Number(b.total_price);
        }
      }
    }

    const result = (customers || []).map((c) => ({
      ...c,
      stats: statsMap[c.id] || { total_bookings: 0, total_spend: 0, completed: 0 },
    }));

    return jsonResponse(result, 200, {
      pagination: { page, per_page: perPage, total: count ?? 0 },
    });
  } catch (e) {
    logger.error('Admin customers error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

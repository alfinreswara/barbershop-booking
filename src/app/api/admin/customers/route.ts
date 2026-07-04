import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, requireRole, getAdminClient } from '@/lib/api-helpers';

// GET /api/admin/customers — List customers with booking history (admin)
export async function GET(request: NextRequest) {
  const user = await requireRole('admin');
  if (user instanceof Response) return user;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get('search');
  const page = parseInt(searchParams.get('page') || '1');
  const perPage = parseInt(searchParams.get('per_page') || '20');

  const admin = getAdminClient();

  // Get customers
  let query = admin
    .from('users')
    .select('*', { count: 'exact' })
    .eq('role', 'customer')
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .range((page - 1) * perPage, page * perPage - 1);

  if (search) {
    query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
  }

  const { data: customers, error, count } = await query;
  if (error) return errorResponse('DB_ERROR', error.message, 500);

  // Get booking stats for each customer
  const customerIds = (customers || []).map((c) => c.id);
  const { data: bookings } = await admin
    .from('bookings')
    .select('customer_id, total_price, status')
    .in('customer_id', customerIds);

  const statsMap: Record<string, { total_bookings: number; total_spend: number; completed: number }> = {};
  for (const b of (bookings || [])) {
    if (!statsMap[b.customer_id]) statsMap[b.customer_id] = { total_bookings: 0, total_spend: 0, completed: 0 };
    statsMap[b.customer_id].total_bookings += 1;
    if (b.status === 'COMPLETED') {
      statsMap[b.customer_id].completed += 1;
      statsMap[b.customer_id].total_spend += Number(b.total_price);
    }
  }

  const result = (customers || []).map((c) => ({
    ...c,
    stats: statsMap[c.id] || { total_bookings: 0, total_spend: 0, completed: 0 },
  }));

  return jsonResponse(result);
}

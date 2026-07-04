import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, requireRole, getAdminClient } from '@/lib/api-helpers';
import { createServerSupabaseClient } from '@/lib/supabase/server';

// GET /api/barbers/:id/time-off
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from('barber_time_off')
    .select('*')
    .eq('barber_id', id)
    .gte('date', new Date().toISOString().split('T')[0])
    .order('date');

  if (error) return errorResponse('DB_ERROR', error.message, 500);
  return jsonResponse(data);
}

// POST /api/barbers/:id/time-off — Set time off (barber or admin)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(['barber', 'admin']);
  if (auth instanceof Response) return auth;
  const { id } = await params;

  try {
    const { date, reason } = await request.json();
    if (!date) return errorResponse('VALIDATION_ERROR', 'Tanggal wajib diisi');

    const admin = getAdminClient();
    const { data, error } = await admin.from('barber_time_off').insert({
      barber_id: id,
      date,
      reason: reason || null,
    }).select().single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data, 201);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

// DELETE /api/barbers/:id/time-off
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(['barber', 'admin']);
  if (auth instanceof Response) return auth;

  const { searchParams } = new URL(request.url);
  const timeOffId = searchParams.get('timeoff_id');
  if (!timeOffId) return errorResponse('VALIDATION_ERROR', 'timeoff_id wajib');

  const admin = getAdminClient();
  await admin.from('barber_time_off').delete().eq('id', timeOffId);
  return jsonResponse({ deleted: true });
}

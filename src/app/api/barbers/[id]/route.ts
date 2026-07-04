import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse, requireRole, getAdminClient } from '@/lib/api-helpers';

// GET /api/barbers/:id — Get barber detail with schedule
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from('barbers')
    .select('*, barber_schedules(*)')
    .eq('id', id)
    .single();

  if (error || !data) return errorResponse('NOT_FOUND', 'Barber tidak ditemukan', 404);
  return jsonResponse(data);
}

// PUT /api/barbers/:id — Update barber (admin only)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole('admin');
  if (auth instanceof Response) return auth;
  const { id } = await params;

  try {
    const body = await request.json();
    const { schedules, ...updates } = body;

    const admin = getAdminClient();

    // Update barber
    const { data, error } = await admin
      .from('barbers')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    // Update schedules if provided
    if (schedules && Array.isArray(schedules)) {
      // Delete existing and re-insert
      await admin.from('barber_schedules').delete().eq('barber_id', id);
      const scheduleRows = schedules.map((s: { day_of_week: number; start_time: string; end_time: string; is_working: boolean }) => ({
        barber_id: id,
        day_of_week: s.day_of_week,
        start_time: s.start_time,
        end_time: s.end_time,
        is_working: s.is_working ?? true,
      }));
      await admin.from('barber_schedules').insert(scheduleRows);
    }

    return jsonResponse(data);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse, requireRole, getAdminClient } from '@/lib/api-helpers';

// GET /api/barbers — List active barbers (public)
export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('barbers')
    .select('*, barber_schedules(*)')
    .eq('is_active', true)
    .order('name');

  if (error) return errorResponse('DB_ERROR', error.message, 500);
  return jsonResponse(data);
}

// POST /api/barbers — Create barber (admin only)
export async function POST(request: NextRequest) {
  const auth = await requireRole('admin');
  if (auth instanceof Response) return auth;

  try {
    const body = await request.json();
    const { name, bio, specialities, photo_url, schedules } = body;

    if (!name) return errorResponse('VALIDATION_ERROR', 'Nama wajib diisi');

    const admin = getAdminClient();

    // Create barber
    const { data: barber, error } = await admin.from('barbers').insert({
      name,
      bio: bio || null,
      specialities: specialities || [],
      photo_url: photo_url || null,
      is_active: true,
      avg_rating: 0,
      total_reviews: 0,
    }).select().single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    // Create default schedules if provided
    if (schedules && Array.isArray(schedules)) {
      const scheduleRows = schedules.map((s: { day_of_week: number; start_time: string; end_time: string; is_working: boolean }) => ({
        barber_id: barber.id,
        day_of_week: s.day_of_week,
        start_time: s.start_time,
        end_time: s.end_time,
        is_working: s.is_working ?? true,
      }));
      await admin.from('barber_schedules').insert(scheduleRows);
    }

    return jsonResponse(barber, 201);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

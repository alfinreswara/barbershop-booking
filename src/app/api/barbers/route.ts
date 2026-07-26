import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  jsonResponse,
  errorResponse,
  requireRole,
  getAdminClient,
  isUser,
  handleError,
} from '@/lib/api-helpers';
import {
  createBarberSchema,
  validateRequest,
  type CreateBarberInput,
} from '@/lib/validation';
import { logger } from '@/lib/logger';

// GET /api/barbers — List active barbers (public)
export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('barbers')
      .select('*, barber_schedules(*)')
      .eq('is_active', true)
      .order('name');

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data);
  } catch (e) {
    logger.error('List barbers error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

// POST /api/barbers — Create barber (admin only)
export async function POST(request: NextRequest) {
  const auth = await requireRole('admin');
  if (!isUser(auth)) return auth;

  try {
    const body = await request.json();
    const input = await validateRequest<CreateBarberInput & { photo_url?: string }>(
      body,
      createBarberSchema
    );

    const admin = getAdminClient();

    const { data: barber, error } = await admin
      .from('barbers')
      .insert({
        name: input.name,
        bio: input.bio || null,
        specialities: input.specialities || [],
        photo_url: (body as { photo_url?: string }).photo_url || null,
        is_active: true,
        avg_rating: 0,
        total_reviews: 0,
      })
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    if (input.schedules && input.schedules.length > 0) {
      const scheduleRows = input.schedules.map((s) => ({
        barber_id: barber.id,
        day_of_week: s.day_of_week,
        start_time: s.start_time,
        end_time: s.end_time,
        is_working: s.is_working ?? true,
      }));
      const { error: schedError } = await admin.from('barber_schedules').insert(scheduleRows);
      if (schedError) {
        logger.warn('Failed to insert barber schedules', {
          message: schedError.message,
          barber_id: barber.id,
        });
      }
    }

    logger.info('Barber created', { barber_id: barber.id, by: auth.id });
    return jsonResponse(barber, 201);
  } catch (e) {
    logger.error('Create barber error', e);
    return handleError(e);
  }
}

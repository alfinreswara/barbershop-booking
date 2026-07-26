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
import { resolveBarberAccount } from '@/lib/barber-account';
import { getCurrentUser } from '@/lib/api-helpers';
import { logger } from '@/lib/logger';

// GET /api/barbers — List barbers. Public callers see active ones only.
export async function GET() {
  try {
    const viewer = await getCurrentUser();
    const isAdmin = viewer?.role === 'admin';

    const supabase = await createServerSupabaseClient();

    // The linked account's email is only embedded for admins — this endpoint is
    // public, and barbers' login addresses are not.
    let query = supabase
      .from('barbers')
      .select(
        isAdmin
          ? '*, barber_schedules(*), users:user_id(id, email, full_name)'
          : '*, barber_schedules(*)'
      )
      .order('name');

    // Admins manage deactivated barbers too, so only public callers are filtered.
    if (!isAdmin) query = query.eq('is_active', true);

    const { data, error } = await query;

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
    const input = await validateRequest<CreateBarberInput>(body, createBarberSchema);

    const admin = getAdminClient();

    // Resolved before the insert so a bad email fails with 400 instead of
    // leaving an orphan barber row behind.
    const userId = input.account_email
      ? await resolveBarberAccount(input.account_email)
      : null;

    const { data: barber, error } = await admin
      .from('barbers')
      .insert({
        name: input.name,
        bio: input.bio || null,
        specialities: input.specialities || [],
        photo_url: input.photo_url || null,
        user_id: userId,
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
    return handleError(e, 'Create barber');
  }
}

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
  updateBarberSchema,
  validateRequest,
} from '@/lib/validation';
import { resolveBarberAccount, demoteUnlinkedAccount } from '@/lib/barber-account';
import { deleteStoredImage } from '@/lib/uploads';
import { logger } from '@/lib/logger';

// GET /api/barbers/:id — Get barber detail with schedule
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase
      .from('barbers')
      .select('*, barber_schedules(*)')
      .eq('id', id)
      .single();

    if (error || !data) return errorResponse('NOT_FOUND', 'Barber tidak ditemukan', 404);
    return jsonResponse(data);
  } catch (e) {
    logger.error('Get barber error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

// PUT /api/barbers/:id — Update barber (admin only)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole('admin');
  if (!isUser(auth)) return auth;
  const { id } = await params;

  try {
    const body = await request.json();
    const { schedules, ...rawUpdates } = body;

    const { account_email: accountEmail, ...updates } = await validateRequest(
      rawUpdates,
      updateBarberSchema
    );

    const admin = getAdminClient();

    // Remember who was linked before, so an account dropped by this edit can be
    // demoted back to customer afterwards.
    const { data: before } = await admin
      .from('barbers')
      .select('user_id, photo_url')
      .eq('id', id)
      .maybeSingle();

    // `undefined` means the field was not submitted — leave the link untouched.
    // An empty string is an explicit unlink.
    const linkChanged = accountEmail !== undefined;
    const userId = linkChanged ? await resolveBarberAccount(accountEmail, id) : undefined;

    const { data, error } = await admin
      .from('barbers')
      .update(linkChanged ? { ...updates, user_id: userId } : updates)
      .eq('id', id)
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    if (linkChanged && before?.user_id && before.user_id !== userId) {
      await demoteUnlinkedAccount(before.user_id);
    }

    // After the row is saved, so a failed update never destroys the live image.
    if (before?.photo_url && before.photo_url !== data.photo_url) {
      await deleteStoredImage(before.photo_url);
    }

    if (schedules && Array.isArray(schedules)) {
      await admin.from('barber_schedules').delete().eq('barber_id', id);
      const scheduleRows = schedules.map(
        (s: {
          day_of_week: number;
          start_time: string;
          end_time: string;
          is_working: boolean;
        }) => ({
          barber_id: id,
          day_of_week: s.day_of_week,
          start_time: s.start_time,
          end_time: s.end_time,
          is_working: s.is_working ?? true,
        })
      );
      const { error: schedError } = await admin.from('barber_schedules').insert(scheduleRows);
      if (schedError) {
        logger.warn('Failed to replace barber schedules', {
          message: schedError.message,
          barber_id: id,
        });
      }
    }

    logger.info('Barber updated', { barber_id: id, by: auth.id });
    return jsonResponse(data);
  } catch (e) {
    return handleError(e, 'Update barber');
  }
}

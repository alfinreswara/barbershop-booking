import { NextRequest } from 'next/server';
import {
  jsonResponse,
  errorResponse,
  requireRole,
  getAdminClient,
  isUser,
  handleError,
} from '@/lib/api-helpers';
import { validateRequest } from '@/lib/validation';
import { z } from 'zod';
import { logger } from '@/lib/logger';

const timeOffSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal: YYYY-MM-DD'),
  reason: z.string().max(500).optional().nullable(),
});

// GET /api/barbers/:id/time-off — staff only
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Was unauthenticated, exposing every barber's days off to anyone. Customers
  // never need this — /api/slots/available already accounts for time off when
  // it builds the slot list.
  const auth = await requireRole(['barber', 'admin']);
  if (!isUser(auth)) return auth;

  try {
    const { id } = await params;
    // `barber_time_off` has an RLS policy for the owning barber but none for
    // admins, so the request-scoped client returns an empty list to them.
    // Ownership is enforced below instead.
    const admin = getAdminClient();

    if (auth.role === 'barber') {
      const { data: barber } = await admin
        .from('barbers')
        .select('id')
        .eq('id', id)
        .eq('user_id', auth.id)
        .maybeSingle();

      if (!barber) return errorResponse('FORBIDDEN', 'Bukan data barber ini', 403);
    }

    const { data, error } = await admin
      .from('barber_time_off')
      .select('*')
      .eq('barber_id', id)
      .gte('date', new Date().toISOString().split('T')[0])
      .order('date');

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data);
  } catch (e) {
    logger.error('List time-off error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

// POST /api/barbers/:id/time-off — Set time off (barber or admin)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(['barber', 'admin']);
  if (!isUser(auth)) return auth;
  const { id } = await params;

  try {
    // Barber can only manage own barber profile
    if (auth.role === 'barber') {
      const admin = getAdminClient();
      const { data: barber } = await admin
        .from('barbers')
        .select('id, user_id')
        .eq('id', id)
        .maybeSingle();
      if (!barber || barber.user_id !== auth.id) {
        return errorResponse('FORBIDDEN', 'Bukan profil barber kamu', 403);
      }
    }

    const body = await request.json();
    const { date, reason } = await validateRequest<{ date: string; reason?: string | null }>(
      body,
      timeOffSchema
    );

    const admin = getAdminClient();
    const { data, error } = await admin
      .from('barber_time_off')
      .insert({
        barber_id: id,
        date,
        reason: reason || null,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return errorResponse('CONFLICT', 'Time-off untuk tanggal ini sudah ada', 409);
      }
      return errorResponse('DB_ERROR', error.message, 500);
    }

    logger.info('Time-off created', { barber_id: id, date, by: auth.id });
    return jsonResponse(data, 201);
  } catch (e) {
    return handleError(e, 'Create time-off');
  }
}

// DELETE /api/barbers/:id/time-off
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(['barber', 'admin']);
  if (!isUser(auth)) return auth;
  const { id } = await params;

  try {
    const { searchParams } = new URL(request.url);
    const timeOffId = searchParams.get('timeoff_id');
    if (!timeOffId) return errorResponse('VALIDATION_ERROR', 'timeoff_id wajib');

    const admin = getAdminClient();

    if (auth.role === 'barber') {
      const { data: barber } = await admin
        .from('barbers')
        .select('id, user_id')
        .eq('id', id)
        .maybeSingle();
      if (!barber || barber.user_id !== auth.id) {
        return errorResponse('FORBIDDEN', 'Bukan profil barber kamu', 403);
      }
    }

    const { error } = await admin
      .from('barber_time_off')
      .delete()
      .eq('id', timeOffId)
      .eq('barber_id', id);

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    logger.info('Time-off deleted', { barber_id: id, timeoff_id: timeOffId, by: auth.id });
    return jsonResponse({ deleted: true });
  } catch (e) {
    logger.error('Delete time-off error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

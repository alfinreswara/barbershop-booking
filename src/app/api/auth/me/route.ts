import { NextRequest } from 'next/server';
import {
  getCurrentUser,
  requireAuth,
  isUser,
  jsonResponse,
  errorResponse,
  getAdminClient,
  handleError,
} from '@/lib/api-helpers';
import {
  updateProfileSchema,
  validateRequest,
  type UpdateProfileInput,
} from '@/lib/validation';
import { deleteStoredImage } from '@/lib/uploads';
import { logger } from '@/lib/logger';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return errorResponse('UNAUTHORIZED', 'Belum login', 401);
    return jsonResponse(user);
  } catch (e) {
    logger.error('auth/me error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

/**
 * PATCH /api/auth/me — update the signed-in user's own profile.
 *
 * The profile page used to write to `users` straight from the browser with the
 * anon key. That left validation and audit logging entirely to RLS, which is
 * row-level and could not stop a customer from setting their own `role`.
 * Migration 004 closes that at the database; this endpoint is where the write
 * belongs, so input is checked and the change is recorded.
 *
 * Only the three self-editable columns are ever written — the update is built
 * field by field rather than spread from the request body, so a new column
 * cannot become writable by accident.
 */
export async function PATCH(request: NextRequest) {
  const user = await requireAuth();
  if (!isUser(user)) return user;

  try {
    const body = await request.json();
    const input = await validateRequest<UpdateProfileInput>(body, updateProfileSchema);

    const admin = getAdminClient();

    const { data: before } = await admin
      .from('users')
      .select('avatar_url')
      .eq('id', user.id)
      .maybeSingle();

    const { data, error } = await admin
      .from('users')
      .update({
        full_name: input.full_name,
        phone: input.phone || null,
        ...(input.avatar_url !== undefined ? { avatar_url: input.avatar_url || null } : {}),
      })
      .eq('id', user.id)
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    // After the row is saved, so a failed update never destroys the live image.
    if (before?.avatar_url && before.avatar_url !== data.avatar_url) {
      await deleteStoredImage(before.avatar_url);
    }

    logger.info('Profile updated', { user_id: user.id });
    return jsonResponse(data);
  } catch (e) {
    return handleError(e, 'Update profile');
  }
}

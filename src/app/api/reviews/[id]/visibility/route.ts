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

const visibilitySchema = z.object({
  is_visible: z.boolean(),
});

// PATCH /api/reviews/:id/visibility — Toggle visibility (admin)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireRole('admin');
  if (!isUser(user)) return user;
  const { id } = await params;

  try {
    const body = await request.json();
    const { is_visible } = await validateRequest<{ is_visible: boolean }>(
      body,
      visibilitySchema
    );

    const admin = getAdminClient();
    const { data, error } = await admin
      .from('reviews')
      .update({ is_visible })
      .eq('id', id)
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    logger.info('Review visibility updated', {
      review_id: id,
      is_visible,
      by: user.id,
    });
    return jsonResponse(data);
  } catch (e) {
    logger.error('Update review visibility error', e);
    return handleError(e);
  }
}

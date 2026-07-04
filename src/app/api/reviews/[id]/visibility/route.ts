import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, requireRole, getAdminClient } from '@/lib/api-helpers';

// PATCH /api/reviews/:id/visibility — Toggle visibility (admin)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireRole('admin');
  if (user instanceof Response) return user;
  const { id } = await params;

  try {
    const { is_visible } = await request.json();

    const admin = getAdminClient();
    const { data, error } = await admin
      .from('reviews')
      .update({ is_visible })
      .eq('id', id)
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

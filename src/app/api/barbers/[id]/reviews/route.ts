import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse } from '@/lib/api-helpers';
import { logger } from '@/lib/logger';

// GET /api/barbers/:id/reviews — List barber's visible reviews
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase
      .from('reviews')
      .select('*, users:customer_id(full_name, avatar_url)')
      .eq('barber_id', id)
      .eq('is_visible', true)
      .order('created_at', { ascending: false });

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data);
  } catch (e) {
    logger.error('List barber reviews error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

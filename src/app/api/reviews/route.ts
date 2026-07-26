import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  jsonResponse,
  errorResponse,
  requireAuth,
  getAdminClient,
  isUser,
  handleError,
} from '@/lib/api-helpers';
import {
  createReviewSchema,
  validateRequest,
  type CreateReviewInput,
} from '@/lib/validation';
import { logger } from '@/lib/logger';

// GET /api/reviews — List visible reviews (public)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const barberId = searchParams.get('barber_id');

    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from('reviews')
      .select('*, users:customer_id(full_name, avatar_url)')
      .eq('is_visible', true)
      .order('created_at', { ascending: false });

    if (barberId) {
      query = query.eq('barber_id', barberId);
    }

    const { data, error } = await query;
    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data);
  } catch (e) {
    logger.error('List reviews error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

// POST /api/reviews — Create review (customer)
export async function POST(request: NextRequest) {
  const user = await requireAuth();
  if (!isUser(user)) return user;

  try {
    const body = await request.json();
    if (body && typeof body === 'object' && body.rating != null) {
      body.rating = Number(body.rating);
    }

    const input = await validateRequest<CreateReviewInput>(body, createReviewSchema);
    const { booking_id, rating, comment, photo_urls } = input;

    const admin = getAdminClient();

    const { data: booking } = await admin
      .from('bookings')
      .select('*')
      .eq('id', booking_id)
      .maybeSingle();

    if (!booking) return errorResponse('NOT_FOUND', 'Booking tidak ditemukan', 404);
    if (booking.status !== 'COMPLETED') {
      return errorResponse(
        'INVALID_STATUS',
        'Review hanya bisa diberikan untuk booking yang sudah selesai'
      );
    }
    if (booking.customer_id !== user.id) {
      return errorResponse('FORBIDDEN', 'Bukan booking kamu', 403);
    }

    const { data: existingReview } = await admin
      .from('reviews')
      .select('id')
      .eq('booking_id', booking_id)
      .maybeSingle();

    if (existingReview) {
      return errorResponse('ALREADY_REVIEWED', 'Booking ini sudah diulas', 409);
    }

    const { data: review, error } = await admin
      .from('reviews')
      .insert({
        booking_id,
        customer_id: user.id,
        barber_id: booking.barber_id,
        rating,
        comment: comment || null,
        photo_urls: photo_urls || [],
        is_visible: true,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return errorResponse('ALREADY_REVIEWED', 'Booking ini sudah diulas', 409);
      }
      return errorResponse('DB_ERROR', error.message, 500);
    }

    // Barber avg_rating is auto-updated via database trigger
    logger.info('Review created', {
      review_id: review.id,
      booking_id,
      rating,
      by: user.id,
    });

    return jsonResponse(review, 201);
  } catch (e) {
    logger.error('Create review error', e);
    return handleError(e);
  }
}

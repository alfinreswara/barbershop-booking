import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse, requireAuth, getAdminClient } from '@/lib/api-helpers';

// GET /api/reviews — List visible reviews (public)
export async function GET(request: NextRequest) {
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
}

// POST /api/reviews — Create review (customer)
export async function POST(request: NextRequest) {
  const user = await requireAuth();
  if (user instanceof Response) return user;

  try {
    const { booking_id, rating, comment, photo_urls } = await request.json();

    if (!booking_id || !rating) {
      return errorResponse('VALIDATION_ERROR', 'booking_id dan rating wajib diisi');
    }

    if (rating < 1 || rating > 5) {
      return errorResponse('VALIDATION_ERROR', 'Rating harus antara 1-5');
    }

    const admin = getAdminClient();

    // Check booking exists and is COMPLETED
    const { data: booking } = await admin.from('bookings').select('*').eq('id', booking_id).single();
    if (!booking) return errorResponse('NOT_FOUND', 'Booking tidak ditemukan', 404);
    if (booking.status !== 'COMPLETED') {
      return errorResponse('INVALID_STATUS', 'Review hanya bisa diberikan untuk booking yang sudah selesai');
    }
    if (booking.customer_id !== user.id) {
      return errorResponse('FORBIDDEN', 'Bukan booking kamu', 403);
    }

    // Check if already reviewed
    const { data: existingReview } = await admin.from('reviews').select('id').eq('booking_id', booking_id).single();
    if (existingReview) {
      return errorResponse('ALREADY_REVIEWED', 'Booking ini sudah diulas');
    }

    // Create review
    const { data: review, error } = await admin.from('reviews').insert({
      booking_id,
      customer_id: user.id,
      barber_id: booking.barber_id,
      rating,
      comment: comment || null,
      photo_urls: photo_urls || [],
      is_visible: true,
    }).select().single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    // Barber avg_rating is auto-updated via database trigger

    return jsonResponse(review, 201);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

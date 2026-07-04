import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse, requireRole, getAdminClient } from '@/lib/api-helpers';

// GET /api/services — List active services (public)
export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('services')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) return errorResponse('DB_ERROR', error.message, 500);
  return jsonResponse(data);
}

// POST /api/services — Create service (admin only)
export async function POST(request: NextRequest) {
  const auth = await requireRole('admin');
  if (auth instanceof Response) return auth;

  try {
    const body = await request.json();
    const { name, description, price, duration_min, category, image_url, sort_order } = body;

    if (!name || !price || !duration_min) {
      return errorResponse('VALIDATION_ERROR', 'Nama, harga, dan durasi wajib diisi');
    }

    const admin = getAdminClient();
    const { data, error } = await admin.from('services').insert({
      name,
      description: description || null,
      price: Number(price),
      duration_min: Number(duration_min),
      category: category || null,
      image_url: image_url || null,
      is_active: true,
      sort_order: sort_order || 0,
    }).select().single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data, 201);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

// PUT /api/services — Update service (admin only)
export async function PUT(request: NextRequest) {
  const auth = await requireRole('admin');
  if (auth instanceof Response) return auth;

  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) return errorResponse('VALIDATION_ERROR', 'ID wajib diisi');

    const admin = getAdminClient();
    const { data, error } = await admin.from('services').update(updates).eq('id', id).select().single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

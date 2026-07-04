import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { jsonResponse, errorResponse, requireRole, getAdminClient } from '@/lib/api-helpers';

// GET /api/admin/settings — Get shop settings
export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.from('shop_settings').select('*').limit(1).single();
  if (error) return errorResponse('DB_ERROR', error.message, 500);
  return jsonResponse(data);
}

// PUT /api/admin/settings — Update shop settings (admin)
export async function PUT(request: NextRequest) {
  const user = await requireRole('admin');
  if (user instanceof Response) return user;

  try {
    const updates = await request.json();
    const admin = getAdminClient();

    const { data: existing } = await admin.from('shop_settings').select('id').limit(1).single();
    if (!existing) {
      // Create if not exists
      const { data, error } = await admin.from('shop_settings').insert(updates).select().single();
      if (error) return errorResponse('DB_ERROR', error.message, 500);
      return jsonResponse(data, 201);
    }

    const { data, error } = await admin
      .from('shop_settings')
      .update(updates)
      .eq('id', existing.id)
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data);
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

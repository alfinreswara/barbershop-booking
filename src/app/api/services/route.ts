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
  createServiceSchema,
  updateServiceSchema,
  validateRequest,
  type CreateServiceInput,
} from '@/lib/validation';
import { deleteStoredImage } from '@/lib/uploads';
import { logger } from '@/lib/logger';
import { z } from 'zod';

// GET /api/services — List active services (public)
export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('services')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    return jsonResponse(data);
  } catch (e) {
    logger.error('List services error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

// POST /api/services — Create service (admin only)
export async function POST(request: NextRequest) {
  const auth = await requireRole('admin');
  if (!isUser(auth)) return auth;

  try {
    const body = await request.json();
    // Coerce numeric fields from form payloads
    if (body && typeof body === 'object') {
      if (body.price != null) body.price = Number(body.price);
      if (body.duration_min != null) body.duration_min = Number(body.duration_min);
      if (body.sort_order != null) body.sort_order = Number(body.sort_order);
    }

    const input = await validateRequest<CreateServiceInput & { sort_order?: number }>(
      body,
      createServiceSchema.extend({ sort_order: z.number().int().optional() })
    );

    const admin = getAdminClient();
    const { data, error } = await admin
      .from('services')
      .insert({
        name: input.name,
        description: input.description || null,
        price: input.price,
        duration_min: input.duration_min,
        category: input.category || null,
        image_url: input.image_url || null,
        is_active: true,
        sort_order: (input as { sort_order?: number }).sort_order || 0,
      })
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    logger.info('Service created', { service_id: data.id, by: auth.id });
    return jsonResponse(data, 201);
  } catch (e) {
    return handleError(e, 'Create service');
  }
}

// PUT /api/services — Update service (admin only)
export async function PUT(request: NextRequest) {
  const auth = await requireRole('admin');
  if (!isUser(auth)) return auth;

  try {
    const body = await request.json();
    if (body && typeof body === 'object') {
      if (body.price != null) body.price = Number(body.price);
      if (body.duration_min != null) body.duration_min = Number(body.duration_min);
    }

    const updateBodySchema = updateServiceSchema.extend({
      id: z.string().min(1, 'ID wajib diisi'),
    });
    const { id, ...updates } = await validateRequest<{
      id: string;
    } & Partial<CreateServiceInput> & { is_active?: boolean }>(body, updateBodySchema);

    const admin = getAdminClient();

    const { data: before } = await admin
      .from('services')
      .select('image_url')
      .eq('id', id)
      .maybeSingle();

    const { data, error } = await admin
      .from('services')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);

    // After the row is saved, so a failed update never destroys the live image.
    if (before?.image_url && before.image_url !== data.image_url) {
      await deleteStoredImage(before.image_url);
    }

    logger.info('Service updated', { service_id: id, by: auth.id });
    return jsonResponse(data);
  } catch (e) {
    return handleError(e, 'Update service');
  }
}

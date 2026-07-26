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
import { logger } from '@/lib/logger';
import { z } from 'zod';
import { validateRequest } from '@/lib/validation';

const timeRegex = /^\d{2}:\d{2}(:\d{2})?$/;

const shopSettingsSchema = z
  .object({
    shop_name: z.string().min(1).max(100).optional(),
    address: z.string().max(500).optional().nullable(),
    phone: z.string().max(30).optional().nullable(),
    email: z.string().email().optional().nullable().or(z.literal('')),
    logo_url: z.string().url().optional().nullable().or(z.literal('')),
    buffer_time_min: z.number().int().min(0).max(120).optional(),
    mon_open: z.string().regex(timeRegex).optional().nullable(),
    mon_close: z.string().regex(timeRegex).optional().nullable(),
    mon_is_open: z.boolean().optional(),
    tue_open: z.string().regex(timeRegex).optional().nullable(),
    tue_close: z.string().regex(timeRegex).optional().nullable(),
    tue_is_open: z.boolean().optional(),
    wed_open: z.string().regex(timeRegex).optional().nullable(),
    wed_close: z.string().regex(timeRegex).optional().nullable(),
    wed_is_open: z.boolean().optional(),
    thu_open: z.string().regex(timeRegex).optional().nullable(),
    thu_close: z.string().regex(timeRegex).optional().nullable(),
    thu_is_open: z.boolean().optional(),
    fri_open: z.string().regex(timeRegex).optional().nullable(),
    fri_close: z.string().regex(timeRegex).optional().nullable(),
    fri_is_open: z.boolean().optional(),
    sat_open: z.string().regex(timeRegex).optional().nullable(),
    sat_close: z.string().regex(timeRegex).optional().nullable(),
    sat_is_open: z.boolean().optional(),
    sun_open: z.string().regex(timeRegex).optional().nullable(),
    sun_close: z.string().regex(timeRegex).optional().nullable(),
    sun_is_open: z.boolean().optional(),
  })
  .strict();

// GET /api/admin/settings — Get shop settings (public read OK via RLS; keep open)
export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('shop_settings')
      .select('*')
      .limit(1)
      .maybeSingle();
    if (error) return errorResponse('DB_ERROR', error.message, 500);
    if (!data) return errorResponse('NOT_FOUND', 'Pengaturan toko tidak ditemukan', 404);
    return jsonResponse(data);
  } catch (e) {
    logger.error('Get settings error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

// PUT /api/admin/settings — Update shop settings (admin)
export async function PUT(request: NextRequest) {
  const user = await requireRole('admin');
  if (!isUser(user)) return user;

  try {
    const body = await request.json();
    if (body && typeof body === 'object' && body.buffer_time_min != null) {
      body.buffer_time_min = Number(body.buffer_time_min);
    }

    const updates = await validateRequest<z.infer<typeof shopSettingsSchema>>(
      body,
      shopSettingsSchema
    );

    // Never allow id overwrite via body
    const admin = getAdminClient();
    const { data: existing } = await admin
      .from('shop_settings')
      .select('id')
      .limit(1)
      .maybeSingle();

    if (!existing) {
      if (!updates.shop_name) {
        return errorResponse('VALIDATION_ERROR', 'shop_name wajib saat membuat settings');
      }
      const { data, error } = await admin
        .from('shop_settings')
        .insert(updates)
        .select()
        .single();
      if (error) return errorResponse('DB_ERROR', error.message, 500);
      logger.info('Shop settings created', { by: user.id });
      return jsonResponse(data, 201);
    }

    const { data, error } = await admin
      .from('shop_settings')
      .update(updates)
      .eq('id', existing.id)
      .select()
      .single();

    if (error) return errorResponse('DB_ERROR', error.message, 500);
    logger.info('Shop settings updated', { by: user.id });
    return jsonResponse(data);
  } catch (e) {
    logger.error('Update settings error', e);
    return handleError(e);
  }
}

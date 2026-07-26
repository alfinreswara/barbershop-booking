import { NextRequest } from 'next/server';
import {
  jsonResponse,
  errorResponse,
  requireAuth,
  isUser,
  getAdminClient,
  handleError,
} from '@/lib/api-helpers';
import {
  IMAGE_BUCKET,
  MAX_IMAGE_BYTES,
  ALLOWED_IMAGE_TYPES,
  isUploadKind,
  buildObjectPath,
} from '@/lib/uploads';
import { logger } from '@/lib/logger';

/**
 * POST /api/uploads — store an image and return its public URL.
 *
 * Uploading through the API rather than straight from the browser keeps the
 * checks on the server: the bucket has no client write policy, so this is the
 * only way in. The caller then saves the returned URL on whatever record it
 * belongs to, through that record's own endpoint.
 *
 * multipart/form-data with:
 *   file — the image
 *   kind — barber | service | avatar
 */
export async function POST(request: NextRequest) {
  const user = await requireAuth();
  if (!isUser(user)) return user;

  try {
    const form = await request.formData();
    const kind = form.get('kind');
    const file = form.get('file');

    if (!isUploadKind(kind)) {
      return errorResponse('VALIDATION_ERROR', 'kind harus barber, service, atau avatar');
    }
    if (!(file instanceof File)) {
      return errorResponse('VALIDATION_ERROR', 'File tidak ditemukan');
    }

    // Barber and service images are shop content; only admins may change them.
    // Avatars are the caller's own, so any signed-in user may upload one.
    if (kind !== 'avatar' && user.role !== 'admin') {
      return errorResponse('FORBIDDEN', 'Hanya admin yang bisa mengunggah gambar ini', 403);
    }

    const extension = ALLOWED_IMAGE_TYPES[file.type];
    if (!extension) {
      return errorResponse(
        'UNSUPPORTED_TYPE',
        `Format ${file.type || 'tidak dikenal'} tidak didukung. Gunakan JPEG, PNG, atau WebP.`
      );
    }
    if (file.size === 0) {
      return errorResponse('VALIDATION_ERROR', 'File kosong');
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return errorResponse(
        'FILE_TOO_LARGE',
        `Ukuran maksimal ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)}MB`,
        413
      );
    }

    const path = buildObjectPath(kind, user.id, extension);
    const admin = getAdminClient();

    const { error } = await admin.storage
      .from(IMAGE_BUCKET)
      .upload(path, await file.arrayBuffer(), {
        contentType: file.type,
        // Paths are unique per upload, so a collision means something is wrong
        // and should surface rather than silently overwrite.
        upsert: false,
      });

    if (error) {
      logger.error('Image upload failed', error, { kind, path });
      return errorResponse('UPLOAD_FAILED', error.message, 500);
    }

    const {
      data: { publicUrl },
    } = admin.storage.from(IMAGE_BUCKET).getPublicUrl(path);

    logger.info('Image uploaded', { kind, path, by: user.id });
    return jsonResponse({ url: publicUrl, path }, 201);
  } catch (e) {
    return handleError(e, 'Upload image');
  }
}

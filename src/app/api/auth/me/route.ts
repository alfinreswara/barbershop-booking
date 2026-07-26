import { getCurrentUser, jsonResponse, errorResponse } from '@/lib/api-helpers';
import { logger } from '@/lib/logger';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return errorResponse('UNAUTHORIZED', 'Belum login', 401);
    return jsonResponse(user);
  } catch (e) {
    logger.error('auth/me error', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

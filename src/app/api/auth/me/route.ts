import { getCurrentUser } from '@/lib/api-helpers';
import { jsonResponse, errorResponse } from '@/lib/api-helpers';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errorResponse('UNAUTHORIZED', 'Belum login', 401);
  return jsonResponse(user);
}

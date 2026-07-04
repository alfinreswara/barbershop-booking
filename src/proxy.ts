import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { isRateLimited } from '@/lib/rate-limit';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Rate Limiting for API routes
  if (pathname.startsWith('/api')) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
    
    if (pathname.startsWith('/api/auth')) {
      // Auth endpoints: limit 20 req/min
      if (isRateLimited(ip, 'auth', 20)) {
        return NextResponse.json(
          { success: false, data: null, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Terlalu banyak permintaan. Silakan coba lagi nanti.' } },
          { status: 429 }
        );
      }
    } else {
      // Public / Other API endpoints: limit 60 req/min
      if (isRateLimited(ip, 'public', 60)) {
        return NextResponse.json(
          { success: false, data: null, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Terlalu banyak permintaan. Silakan coba lagi nanti.' } },
          { status: 429 }
        );
      }
    }
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

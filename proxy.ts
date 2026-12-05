import { NextRequest, NextResponse } from 'next/server';
import { decrypt } from './lib/session';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminRoute = pathname.startsWith('/admin');
  const isAdminApi = pathname.startsWith('/api/admin');
  const isLoginPage = pathname === '/admin' || pathname === '/admin/login';

  // Defense-in-depth for admin APIs. Individual handlers still verify the
  // session, but reject unauthenticated requests here before they reach them.
  if (isAdminApi) {
    const token = request.cookies.get('admin_session')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const session = await decrypt(token);
    if (!session || new Date(session.expiresAt) < new Date()) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  if (isAdminRoute && !isLoginPage) {
    const sessionToken = request.cookies.get('admin_session')?.value;

    if (!sessionToken) {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }

    const session = await decrypt(sessionToken);
    if (!session) {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }

    // Check session expiry
    if (new Date(session.expiresAt) < new Date()) {
      const response = NextResponse.redirect(new URL('/admin/login', request.url));
      response.cookies.delete('admin_session');
      return response;
    }
  }

  // Block access to login page if already authenticated
  if (isLoginPage && request.method === 'GET') {
    const sessionToken = request.cookies.get('admin_session')?.value;
    if (sessionToken) {
      const session = await decrypt(sessionToken);
      if (session && new Date(session.expiresAt) >= new Date()) {
        return NextResponse.redirect(new URL('/admin/dashboard', request.url));
      }
    }
  }

  const response = NextResponse.next();

  // Security headers
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  return response;
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};

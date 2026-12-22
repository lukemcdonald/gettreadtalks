import { NextResponse } from 'next/server';

import { convexAuthNextjsProxy } from '@/services/auth/convex-auth';

export const proxy = convexAuthNextjsProxy((request) => {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(
    'x-pathname',
    `${request.nextUrl.pathname}${request.nextUrl.search}`
  );

  return NextResponse.next({ request: { headers: requestHeaders } });
});

export const config = {
  matcher: ['/((?!auth|_next/static|_next/image|favicon.ico).*)'],
};

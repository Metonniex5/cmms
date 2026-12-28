import { type NextRequest, NextResponse } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Redirect /dashboard without a session to login
  if (pathname.startsWith('/dashboard')) {
    const sessionCookie = request.cookies.get('sb-session')
    if (!sessionCookie) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }

  // Public routes that don't need auth
  if (pathname === '/login' || pathname === '/signup') {
    return NextResponse.next()
  }

  // Redirect authenticated users away from login/signup
  if (pathname === '/login' || pathname === '/signup') {
    const sessionCookie = request.cookies.get('sb-session')
    if (sessionCookie) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
  }

  return NextResponse.next()
}

// Only protect dashboard routes in middleware, not the root
export const config = {
  matcher: ['/dashboard/:path*', '/login', '/signup'],
}

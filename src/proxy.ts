import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { ADMIN_COOKIE, ATHLETE_COOKIE, verifySessionToken } from './app/lib/session'

// U Next.js 16 `middleware` je preimenovan u `proxy`.
// Sesije se provjeravaju kriptografski (potpis + istek), ne samo prisustvom cookieja.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  const admin = await verifySessionToken(request.cookies.get(ADMIN_COOKIE)?.value, 'admin')
  const athlete = await verifySessionToken(request.cookies.get(ATHLETE_COOKIE)?.value, 'athlete')

  // /exercises i /leaderboard: potrebna valjana sesija sportiste ili admina
  if (pathname.startsWith('/exercises') || pathname.startsWith('/leaderboard')) {
    if (!athlete && !admin) {
      return NextResponse.redirect(new URL('/login', request.nextUrl))
    }
  }

  // /admin rute (osim /admin/login)
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    if (!admin) {
      return NextResponse.redirect(new URL('/admin/login', request.nextUrl))
    }
  }

  // /portal/[id]: sportista smije samo na svoj portal
  if (pathname.startsWith('/portal/')) {
    const id = pathname.split('/')[2]
    if (!admin && (!athlete || athlete.sub !== id)) {
      return NextResponse.redirect(new URL('/login', request.nextUrl))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/exercises/:path*', '/admin/:path*', '/leaderboard/:path*', '/portal/:path*'],
}

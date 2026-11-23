import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import {
  ADMIN_COOKIE,
  ATHLETE_COOKIE,
  createSessionToken,
  verifySessionToken,
  type SessionPayload,
  type SessionRole,
} from './session'

export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24 * 7 // 7 dana

export async function getAdminSession(): Promise<SessionPayload | null> {
  const cs = await cookies()
  return verifySessionToken(cs.get(ADMIN_COOKIE)?.value, 'admin')
}

export async function getAthleteSession(): Promise<SessionPayload | null> {
  const cs = await cookies()
  return verifySessionToken(cs.get(ATHLETE_COOKIE)?.value, 'athlete')
}

/** Koristi se na početku SVAKE admin server akcije i admin stranice. */
export async function requireAdmin(): Promise<SessionPayload> {
  const session = await getAdminSession()
  if (!session) redirect('/admin/login')
  return session
}

/** Ko god da je prijavljen (admin ima prednost). Za API rute i zajedničke stranice. */
export async function getIdentity(): Promise<SessionPayload | null> {
  return (await getAdminSession()) ?? (await getAthleteSession())
}

/** Postavlja potpisani cookie sesije. */
export async function setSessionCookie(
  role: SessionRole,
  sub: string,
  maxAgeSeconds: number
): Promise<void> {
  const token = await createSessionToken(role, sub, maxAgeSeconds)
  const cs = await cookies()
  cs.set(role === 'admin' ? ADMIN_COOKIE : ATHLETE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeSeconds,
  })
}

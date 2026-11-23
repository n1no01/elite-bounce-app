// Potpisane sesije (HMAC-SHA256) preko Web Crypto API-ja.
// Ovaj fajl NE smije importovati ništa vezano za Node (fs, crypto...) ni next/headers,
// jer ga koristi i middleware.

export type SessionRole = 'admin' | 'athlete'

export interface SessionPayload {
  role: SessionRole
  sub: string // za admina 'admin', za sportistu njegov UUID
  exp: number // unix sekunde
}

export const ADMIN_COOKIE = 'admin_auth'
export const ATHLETE_COOKIE = 'athlete_session'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function getSecret(): string {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET nije postavljen ili je kraći od 32 znaka.')
  }
  return secret
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(str: string): Uint8Array<ArrayBuffer> {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4)
  const bin = atob(padded)
  const bytes = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

async function getKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  )
}

/** Kreira potpisani token sesije. Baca grešku ako SESSION_SECRET nije postavljen. */
export async function createSessionToken(
  role: SessionRole,
  sub: string,
  maxAgeSeconds: number
): Promise<string> {
  const payload: SessionPayload = {
    role,
    sub,
    exp: Math.floor(Date.now() / 1000) + maxAgeSeconds,
  }
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)))
  const key = await getKey()
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64))
  return `${payloadB64}.${toBase64Url(new Uint8Array(sig))}`
}

/** Vraća payload ako je token ispravno potpisan i nije istekao, inače null. */
export async function verifySessionToken(
  token: string | undefined | null,
  expectedRole?: SessionRole
): Promise<SessionPayload | null> {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null

  try {
    const [payloadB64, sigB64] = parts
    const key = await getKey()
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(sigB64),
      encoder.encode(payloadB64)
    )
    if (!valid) return null

    const payload = JSON.parse(decoder.decode(fromBase64Url(payloadB64))) as SessionPayload
    if (payload.role !== 'admin' && payload.role !== 'athlete') return null
    if (typeof payload.sub !== 'string' || typeof payload.exp !== 'number') return null
    if (payload.exp <= Math.floor(Date.now() / 1000)) return null
    if (expectedRole && payload.role !== expectedRole) return null

    return payload
  } catch {
    return null
  }
}

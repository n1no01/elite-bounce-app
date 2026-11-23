import crypto from 'crypto'

export const MIN_PASSWORD_LENGTH = 8
// bcrypt ignoriše sve nakon 72 bajta, pa duže lozinke odbijamo
export const MAX_PASSWORD_LENGTH = 72

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

export function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

export function isValidEmail(value: string): boolean {
  return value.length <= 254 && EMAIL_RE.test(value)
}

/** Vraća poruku greške ili null ako je lozinka u redu. Lozinku NE trimamo. */
export function validatePassword(password: unknown): string | null {
  if (typeof password !== 'string' || password.length === 0) return 'Lozinka je obavezna.'
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Lozinka mora imati najmanje ${MIN_PASSWORD_LENGTH} znakova.`
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Lozinka može imati najviše ${MAX_PASSWORD_LENGTH} znakova.`
  }
  return null
}

const SECRET_COLUMNS = ['password', 'reset_token', 'reset_token_expires'] as const

/** Uklanja osjetljive kolone iz reda athletes prije nego što ode u stranicu/komponentu. */
export function omitSecrets<T extends object>(row: T): Omit<T, (typeof SECRET_COLUMNS)[number]> {
  const copy: Record<string, unknown> = { ...(row as Record<string, unknown>) }
  for (const col of SECRET_COLUMNS) delete copy[col]
  return copy as Omit<T, (typeof SECRET_COLUMNS)[number]>
}

/** Escape za umetanje korisničkog teksta u HTML (mailovi). */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Poređenje stringova u konstantnom vremenu (bez curenja dužine). */
export function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest()
  const hb = crypto.createHash('sha256').update(b).digest()
  return crypto.timingSafeEqual(ha, hb)
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex')
}

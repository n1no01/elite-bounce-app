import { headers } from 'next/headers'
import { query } from './db'

// Rate limit u bazi (radi ispravno i na serverless okruženju gdje memorija nije dijeljena).
// Tabela se kreira automatski; isti SQL je u db/security.sql ako je želiš kreirati ručno.

let tableReady: Promise<void> | null = null

function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = (async () => {
      await query(
        `CREATE TABLE IF NOT EXISTS rate_limits (
           key        text        NOT NULL,
           created_at timestamptz NOT NULL DEFAULT NOW()
         )`
      )
      await query(
        `CREATE INDEX IF NOT EXISTS rate_limits_key_created_idx ON rate_limits (key, created_at)`
      )
    })().catch((err) => {
      tableReady = null
      throw err
    })
  }
  return tableReady
}

export async function getClientIp(): Promise<string> {
  const h = await headers()
  const forwarded = h.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return h.get('x-real-ip')?.trim() || 'unknown'
}

/** Da li je ključ već dostigao limit pokušaja u zadanom vremenskom prozoru? */
export async function isRateLimited(
  key: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<boolean> {
  try {
    await ensureTable()
    const res = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
         FROM rate_limits
        WHERE key = $1 AND created_at > NOW() - make_interval(secs => $2::int)`,
      [key, windowSeconds]
    )
    return Number(res.rows[0]?.count ?? 0) >= maxAttempts
  } catch (err) {
    // Ako rate limit tabela ne radi, ne blokiramo korisnike (fail-open), ali bilježimo grešku.
    console.error('Rate limit provjera nije uspjela:', err)
    return false
  }
}

/** Zabilježi jedan pokušaj (neuspjeli login, zahtjev za reset...). */
export async function registerAttempt(key: string): Promise<void> {
  try {
    await ensureTable()
    await query('INSERT INTO rate_limits (key) VALUES ($1)', [key])
    // Povremeno čišćenje starih zapisa
    if (Math.random() < 0.02) {
      await query(`DELETE FROM rate_limits WHERE created_at < NOW() - INTERVAL '1 day'`)
    }
  } catch (err) {
    console.error('Rate limit upis nije uspio:', err)
  }
}

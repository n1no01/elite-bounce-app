'use server'

import { query } from '../lib/db'
import { getResend } from '../lib/mail'
import { getClientIp, isRateLimited, registerAttempt } from '../lib/rate-limit'
import { escapeHtml, isValidEmail, normalizeEmail, sha256Hex } from '../lib/security'
import crypto from 'crypto'

const GENERIC_SUCCESS = 'Ako email postoji u sistemu, poslan je link za resetovanje.'

export async function requestPasswordReset(formData: FormData) {
  const email = normalizeEmail(formData.get('email'))

  if (!email || !isValidEmail(email)) return { error: 'Unesi ispravnu email adresu.' }

  // Link u mailu gradimo iz NEXT_PUBLIC_APP_URL; bez toga ne šaljemo ništa
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '')
  if (!appUrl || !/^https?:\/\//.test(appUrl)) {
    console.error('NEXT_PUBLIC_APP_URL nije postavljen ili nije ispravan URL.')
    return { error: 'Resetovanje lozinke trenutno nije dostupno. Kontaktiraj trenera.' }
  }

  // Rate limit: po IP adresi i po emailu (ne otkriva da li nalog postoji)
  const ip = await getClientIp()
  const ipKey = `reset:ip:${ip}`
  const emailKey = `reset:email:${email}`
  if ((await isRateLimited(ipKey, 10, 3600)) || (await isRateLimited(emailKey, 3, 3600))) {
    return { error: 'Previše zahtjeva. Pokušaj ponovo za sat vremena.' }
  }
  await registerAttempt(ipKey)
  await registerAttempt(emailKey)

  // 1. Provjeri da li korisnik postoji u bazi (email je case-insensitive)
  const userRes = await query<{ id: string; full_name: string }>(
    'SELECT id, full_name FROM athletes WHERE LOWER(email) = $1 LIMIT 1',
    [email]
  )
  if (userRes.rows.length === 0) {
    // Iz sigurnosnih razloga vrati istu poruku da se ne otkriva ko ima nalog
    return { success: GENERIC_SUCCESS }
  }

  const user = userRes.rows[0]

  // 2. Generiši nasumični token; u bazu ide samo njegov SHA-256 hash, a korisniku original u linku
  const resetToken = crypto.randomBytes(32).toString('hex')
  const tokenHash = sha256Hex(resetToken)
  const tokenExpires = new Date(Date.now() + 15 * 60 * 1000) // +15 min

  // 3. Sačuvaj hash tokena u bazu
  await query(
    'UPDATE athletes SET reset_token = $1, reset_token_expires = $2 WHERE id = $3',
    [tokenHash, tokenExpires, user.id]
  )

  // 4. Pošalji mail sa linkom za reset
  const resetLink = `${appUrl}/reset-password?token=${resetToken}`

  try {
    await getResend().emails.send({
      from: 'Elite Bounce <info@elitebounce.fit>',
      to: email,
      subject: 'Resetovanje lozinke - Elite Bounce',
      html: `
        <div style="font-family: sans-serif; padding: 20px; background: #0a0a0a; color: #fff;">
          <h2>Pozdrav ${escapeHtml(user.full_name)},</h2>
          <p>Zatraženo je resetovanje lozinke za tvoj nalog.</p>
          <p>Klikni na dugme ispod kako bi postavio/la novu lozinku (link važi 15 minuta):</p>
          <a href="${escapeHtml(resetLink)}" style="display: inline-block; background: #d4af37; color: #000; padding: 12px 20px; font-weight: bold; text-decoration: none; border-radius: 5px;">Resetuj Lozinku</a>
          <p style="margin-top: 20px; font-size: 12px; color: #888;">Ako nisi ti zatražio/la ovo, zanemari ovaj mail.</p>
        </div>
      `,
    })
  } catch (err) {
    // Ne otkrivamo korisniku da li je slanje uspjelo (isti odgovor kao i za nepostojeći nalog)
    console.error('Greška pri slanju reset maila:', err)
  }

  return { success: GENERIC_SUCCESS }
}

'use server'

import { query } from '../lib/db'
import { sha256Hex, validatePassword } from '../lib/security'
import bcrypt from 'bcryptjs'

export async function resetPassword(formData: FormData) {
  const token = formData.get('token') as string
  const newPassword = (formData.get('password') as string) ?? '' // lozinku ne trimamo

  if (!token || !newPassword) return { error: 'Nevažeći podaci' }

  const passwordError = validatePassword(newPassword)
  if (passwordError) return { error: passwordError }

  // U bazi je sačuvan samo SHA-256 hash tokena
  const tokenHash = sha256Hex(token)

  // 1. Provjeri da li postoji korisnik s tim tokenom i da li je token još važeći
  const userRes = await query<{ id: string }>(
    'SELECT id FROM athletes WHERE reset_token = $1 AND reset_token_expires > NOW()',
    [tokenHash]
  )

  if (userRes.rows.length === 0) {
    return { error: 'Link za resetovanje je nevažeći ili je istekao.' }
  }

  const userId = userRes.rows[0].id

  // 2. Heširaj novu lozinku
  const hashedPassword = await bcrypt.hash(newPassword, 10)

  // 3. Ažuriraj lozinku i poništi token u jednom upitu (token se može iskoristiti samo jednom)
  const updated = await query(
    `UPDATE athletes
        SET password = $1, reset_token = NULL, reset_token_expires = NULL
      WHERE id = $2 AND reset_token = $3 AND reset_token_expires > NOW()
      RETURNING id`,
    [hashedPassword, userId, tokenHash]
  )

  if (updated.rows.length === 0) {
    return { error: 'Link za resetovanje je nevažeći ili je istekao.' }
  }

  return { success: 'Lozinka je uspješno promijenjena! Sada se možeš prijaviti.' }
}

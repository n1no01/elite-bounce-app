import { Resend } from 'resend'

// Resend klijent se pravi tek kad zatreba, tako da build ne pada ako RESEND_API_KEY nije postavljen.
export function getResend(): Resend {
  const key = process.env.RESEND_API_KEY
  if (!key) throw new Error('RESEND_API_KEY nije postavljen.')
  return new Resend(key)
}

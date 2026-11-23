'use server'

import { query } from '../../lib/db'
import { getAdminSession, getAthleteSession } from '../../lib/auth'
import { isUuid } from '../../lib/security'

const MAX_MESSAGE_LENGTH = 2000

export async function sendMessage(formData: FormData) {
  const athleteId = formData.get('athleteId')
  const content = ((formData.get('content') as string) || '').trim()

  if (!isUuid(athleteId) || !content) {
    return { error: 'Poruka ne može biti prazna.' }
  }
  if (content.length > MAX_MESSAGE_LENGTH) {
    return { error: 'Poruka je predugačka.' }
  }

  // Pošiljalac se određuje iz sesije, ne iz podataka forme
  let sender: 'trainer' | 'athlete' | null = null
  if (await getAdminSession()) {
    sender = 'trainer'
  } else {
    const athlete = await getAthleteSession()
    if (athlete && athlete.sub === athleteId) sender = 'athlete'
  }
  if (!sender) return { error: 'Neovlašten pristup.' }

  try {
    await query(
      `INSERT INTO messages (athlete_id, sender, content) 
       VALUES ($1::uuid, $2, $3)`,
      [athleteId, sender, content]
    )

    return { success: true }
  } catch (error) {
    console.error('Greška pri slanju poruke:', error)
    return { error: 'Slanje poruke nije uspjelo.' }
  }
}

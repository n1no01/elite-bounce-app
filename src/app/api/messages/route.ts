import { NextResponse } from 'next/server'
import { query } from '../../lib/db'
import { getAdminSession, getAthleteSession } from '../../lib/auth'
import { isUuid } from '../../lib/security'

const MAX_MESSAGE_LENGTH = 2000

/**
 * Vraća { sender } ako je pozivalac smio pristupiti prepisci sportista `athleteId`:
 *  - admin može svuda (sender = 'trainer')
 *  - sportista samo svojoj prepisci (sender = 'athlete')
 */
async function authorize(athleteId: string): Promise<{ sender: 'trainer' | 'athlete' } | null> {
  if (await getAdminSession()) return { sender: 'trainer' }
  const athlete = await getAthleteSession()
  if (athlete && athlete.sub === athleteId) return { sender: 'athlete' }
  return null
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const athleteId = searchParams.get('athleteId')

  if (!isUuid(athleteId)) {
    return NextResponse.json({ error: 'athleteId je obavezan' }, { status: 400 })
  }

  if (!(await authorize(athleteId))) {
    return NextResponse.json({ error: 'Neovlašten pristup' }, { status: 401 })
  }

  try {
    const res = await query(
      `SELECT id, athlete_id, sender, content, is_read, created_at 
       FROM messages 
       WHERE athlete_id = $1::uuid 
       ORDER BY created_at ASC`,
      [athleteId]
    )

    return NextResponse.json({ messages: res.rows })
  } catch (error) {
    console.error('Greška pri dohvaćanju poruka:', error)
    return NextResponse.json({ error: 'Greška na serveru' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const athleteId = body?.athleteId
    const content = typeof body?.content === 'string' ? body.content.trim() : ''

    if (!isUuid(athleteId) || !content) {
      return NextResponse.json({ error: 'Nedostaju obavezna polja' }, { status: 400 })
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json({ error: 'Poruka je predugačka' }, { status: 400 })
    }

    // `sender` se NIKAD ne uzima iz zahtjeva, nego iz sesije
    const auth = await authorize(athleteId)
    if (!auth) {
      return NextResponse.json({ error: 'Neovlašten pristup' }, { status: 401 })
    }

    const res = await query(
      `INSERT INTO messages (athlete_id, sender, content)
       VALUES ($1::uuid, $2, $3)
       RETURNING id, athlete_id, sender, content, is_read, created_at`,
      [athleteId, auth.sender, content]
    )

    return NextResponse.json({ message: res.rows[0] }, { status: 201 })
  } catch (error) {
    console.error('Greška pri čuvanju poruke:', error)
    return NextResponse.json({ error: 'Greška na serveru' }, { status: 500 })
  }
}

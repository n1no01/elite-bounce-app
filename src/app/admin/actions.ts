'use server'

import { query } from '../lib/db'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import bcrypt from 'bcryptjs'
import { requireAdmin } from '../lib/auth'
import { ADMIN_COOKIE } from '../lib/session'
import { normalizeEmail, isValidEmail, validatePassword } from '../lib/security'

interface WorkoutExercise {
  name: string
  desc: string
  reps: string
}

// 1. POPRAVLJENA ODJAVA ADMINA (Garantovano briše cookie)
export async function logoutAdmin() {
  const cs = await cookies()
  
  // Eksplicitno obriši i postavi istekao rok sa putanjom '/'
  cs.delete(ADMIN_COOKIE)
  cs.set(ADMIN_COOKIE, '', {
    expires: new Date(0),
    path: '/',
  })

  redirect('/admin/login')
}

export async function addAthlete(formData: FormData) {
  await requireAdmin()
  const fullName = formData.get('fullName') as string
  const emailRaw = normalizeEmail(formData.get('email'))
  const email = emailRaw || null
  const password = (formData.get('password') as string) || null
  const gender = formData.get('gender') as string
  const sport = formData.get('sport') as string || null
  const birthDate = formData.get('birthDate') as string
  const notes = formData.get('notes') as string || null
  const isPaid = formData.get('isPaid') === 'on'

  if (!fullName || !gender || !birthDate) return
  if (email && !isValidEmail(email)) throw new Error('Email adresa nije ispravna.')

  // Heširanje lozinke prije spašavanja u bazu
  let hashedPassword = null
  if (password && password !== '') {
    const passwordError = validatePassword(password)
    if (passwordError) throw new Error(passwordError)
    hashedPassword = await bcrypt.hash(password, 10)
  }

  await query(
    'INSERT INTO athletes (full_name, email, password, gender, sport, birth_date, notes, is_paid, subscription_start_date) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())',
    [fullName, email, hashedPassword, gender, sport, birthDate, notes, isPaid]
  )
  revalidatePath('/admin')
}

export async function updateAthlete(formData: FormData) {
  await requireAdmin()
  const id = formData.get('id') as string
  const fullName = formData.get('fullName') as string
  const password = (formData.get('password') as string) || null
  const gender = formData.get('gender') as string
  const sport = formData.get('sport') as string || null
  const birthDate = formData.get('birthDate') as string
  const notes = formData.get('notes') as string || null
  const isPaid = formData.get('isPaid') === 'on'

  const cleanBirthDate = birthDate.split('T')[0]

  if (!id || !fullName || !gender || !birthDate) return

  // Ako je donesena nova lozinka, heširaj je i ažuriraj
  if (password && password !== '') {
    const passwordError = validatePassword(password)
    if (passwordError) throw new Error(passwordError)
    const hashedPassword = await bcrypt.hash(password, 10)
    await query(
      'UPDATE athletes SET full_name = $1, password = $2, gender = $3, sport = $4, birth_date = $5, notes = $6, is_paid = $7 WHERE id = $8',
      [fullName, hashedPassword, gender, sport, cleanBirthDate, notes, isPaid, id]
    )
  } else {
    // Ako polje za lozinku nije popunjeno, zadrži postojeću lozinku u bazi
    await query(
      'UPDATE athletes SET full_name = $1, gender = $2, sport = $3, birth_date = $4, notes = $5, is_paid = $6 WHERE id = $7',
      [fullName, gender, sport, cleanBirthDate, notes, isPaid, id]
    )
  }

  revalidatePath('/admin')
}

export async function togglePayment(formData: FormData) {
  await requireAdmin()
  const id = formData.get('id') as string
  const currentStatus = formData.get('currentStatus') === 'true'
  
  const newStatus = !currentStatus
  if (newStatus) {
    await query('UPDATE athletes SET is_paid = $1, subscription_start_date = NOW() WHERE id = $2', [newStatus, id])
  } else {
    await query('UPDATE athletes SET is_paid = $1 WHERE id = $2', [newStatus, id])
  }
  
  revalidatePath('/admin')
}

export async function deleteAthlete(formData: FormData) {
  await requireAdmin()
  const id = formData.get('id') as string
  if (!id) return

  await query('DELETE FROM athletes WHERE id = $1', [id])
  revalidatePath('/admin')
}

export async function assignWorkout(formData: FormData) {
  await requireAdmin()
  const selectedAthletes = formData.getAll('athleteIds') as string[]
  const weekLabel = formData.get('weekLabel') as string
  const dayLabel = formData.get('dayLabel') as string
  const coachNotes = formData.get('coachNotes') as string
  const exercisesText = formData.get('exercisesText') as string

  if (!weekLabel || !dayLabel || selectedAthletes.length === 0) {
    throw new Error('Nedostaju obavezni podaci za dodjelu treninga.')
  }

  // Parsiranje vježbi (ako nema trećeg dijela, reps ostaje prazan, nema više '3 x 10')
  const exercises = exercisesText.split('\n').map(line => {
    const parts = line.split('|').map(p => p.trim())
    return {
      name: parts[0] || 'Vježba',
      desc: parts[1] || '',
      reps: parts[2] || '' // Ispravljeno: nema više neželjenog default teksta
    }
  }).filter(ex => ex.name)

  // Ako je izabrano 'all', dohvati sve ID-jeve sportista iz baze
  let targetAthleteIds = selectedAthletes
  if (selectedAthletes.includes('all')) {
    const allAthletesRes = await query<{ id: string }>('SELECT id FROM athletes')
    targetAthleteIds = allAthletesRes.rows.map(a => a.id)
  }

  // Petlja koja upisuje trening za svakog izabranog sportistu
  for (const athleteId of targetAthleteIds) {
    await query(
      `INSERT INTO workouts (athlete_id, week_label, phase_title, coach_notes, exercises, created_at) 
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [athleteId, weekLabel, dayLabel, coachNotes, JSON.stringify(exercises)]
    )
    revalidatePath(`/admin/athletes/${athleteId}`)
  }

  revalidatePath('/admin')
  
  // NEMA više redirect-a! Korisnik ostaje tačno na stranici sa koje je poslao formu.
}

export async function updateWorkout(formData: FormData) {
  await requireAdmin()
  const athleteIds = formData.getAll('athleteIds') as string[]
  const workoutId = formData.get('workoutId') as string
  const weekLabel = formData.get('weekLabel') as string
  const dayLabel = formData.get('dayLabel') as string
  const coachNotes = formData.get('coachNotes') as string
  const exercisesText = formData.get('exercisesText') as string

  if (!workoutId || !weekLabel || !dayLabel) return

  const exercisesArray: WorkoutExercise[] = exercisesText.split('\n').map(line => {
    const parts = line.split('|')
    return {
      name: parts[0]?.trim() || '',
      desc: parts[1]?.trim() || '',
      reps: parts[2]?.trim() || ''
    }
  })

  await query(
    'UPDATE workouts SET week_label = $1, phase_title = $2, coach_notes = $3, exercises = $4 WHERE id = $5',
    [weekLabel, dayLabel, coachNotes, JSON.stringify(exercisesArray), workoutId]
  )

  revalidatePath('/admin')

  for (const id of athleteIds) {
    revalidatePath(`/admin/athletes/${id}`)
  }

  if (athleteIds.length === 1) {
    redirect(`/admin/athletes/${athleteIds[0]}`)
  } else {
    redirect('/admin')
  }
}

export async function deleteWorkout(formData: FormData) {
  await requireAdmin()
  const workoutId = formData.get('workoutId') as string
  if (!workoutId) return

  await query('DELETE FROM workouts WHERE id = $1', [workoutId])
  revalidatePath('/admin')
}

export async function addJumpTest(formData: FormData) {
  await requireAdmin()
  const athleteId = formData.get('athleteId') as string
  const testType = formData.get('testType') as string
  const value = formData.get('value') ? Number(formData.get('value')) : null
  const testDate = formData.get('testDate') as string

  if (!athleteId || !testType || value === null || isNaN(value)) return
  if (testDate && !/^\d{4}-\d{2}-\d{2}$/.test(testDate)) return

  const createdAtValue = `${testDate} 12:00:00`

  if (testDate) {
    await query(
      'INSERT INTO jump_tests (athlete_id, test_type, value, created_at) VALUES ($1, $2, $3, $4)',
      [athleteId, testType, value, createdAtValue]
    )
  } else {
    await query(
      'INSERT INTO jump_tests (athlete_id, test_type, value, created_at) VALUES ($1, $2, $3, NOW())',
      [athleteId, testType, value]
    )
  }

  revalidatePath('/admin')
}

export async function sendNotification(formData: FormData) {
  await requireAdmin()
  const recipientType = formData.get('recipientType') as string
  const athleteId = formData.get('athleteId') as string
  const title = formData.get('title') as string
  const message = formData.get('message') as string

  if (!title || !message) return

  const targetAthleteId = recipientType === 'single' && athleteId ? athleteId : null

  await query(
    'INSERT INTO notifications (athlete_id, title, message) VALUES ($1, $2, $3)',
    [targetAthleteId, title, message]
  )

  revalidatePath('/admin')
}

export async function deleteNotification(formData: FormData) {
  await requireAdmin()
  const notificationId = formData.get('notificationId') as string
  if (!notificationId) return

  await query('DELETE FROM notifications WHERE id = $1', [notificationId])
  revalidatePath('/admin')
}

export async function addExercise(formData: FormData) {
  await requireAdmin()
  const title = formData.get('title') as string
  const description = formData.get('description') as string
  const videoUrl = formData.get('videoUrl') as string

  if (!title || !videoUrl) return

  try {
    await query(
      'INSERT INTO exercises (title, description, video_url) VALUES ($1, $2, $3)',
      [title, description, videoUrl]
    )
    
    revalidatePath('/admin')
    revalidatePath('/exercises')
  } catch (error) {
    console.error('Greška pri spašavanju vježbe:', error)
  }
}

export async function deleteExercise(formData: FormData) {
  await requireAdmin()
  const exerciseId = formData.get('exerciseId') as string
  
  if (!exerciseId) return

  try {
    await query('DELETE FROM exercises WHERE id = $1', [exerciseId])
    revalidatePath('/exercises')
    revalidatePath('/admin')
  } catch (error) {
    console.error('Greška pri brisanju vježbe:', error)
  }
}

// Označi sve nepročitane poruke sportiste kao pročitane
export async function markAthleteMessagesAsRead(athleteId: string) {
  await requireAdmin()
  if (!athleteId) return
  await query("UPDATE messages SET is_read = TRUE WHERE athlete_id = $1 AND sender = 'athlete'", [athleteId])
  revalidatePath('/admin')
}

// Slanje poruke od strane admina
export async function sendAdminMessage(formData: FormData) {
  await requireAdmin()
  const athleteId = formData.get('athleteId') as string
  const message = formData.get('message') as string

  if (!athleteId || !message) return

  await query(
    "INSERT INTO messages (athlete_id, sender, content, is_read, created_at) VALUES ($1, 'trainer', $2, TRUE, NOW())",
    [athleteId, message]
  )
  revalidatePath('/admin')
}

// 1. Kreiranje nove grupe i dodjeljivanje članova
export async function createGroup(formData: FormData) {
  await requireAdmin()
  const name = formData.get('groupName') as string
  const description = formData.get('description') as string
  const athleteIds = formData.getAll('athleteIds') as string[]

  if (!name || name.trim() === '') {
    throw new Error('Naziv grupe je obavezan.')
  }

  // Kreiraj grupu
  const groupRes = await query<{ id: string }>(
    `INSERT INTO groups (name, description, created_at) VALUES ($1, $2, NOW()) RETURNING id`,
    [name.trim(), description || '']
  )

  const groupId = groupRes.rows[0]?.id

  // Ubaci izabrane sportiste u grupu
  if (groupId && athleteIds.length > 0) {
    for (const athleteId of athleteIds) {
      await query(
        `INSERT INTO group_athletes (group_id, athlete_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [groupId, athleteId]
      )
    }
  }

  revalidatePath('/admin')
}

// 2. Brisanje grupe
export async function deleteGroup(formData: FormData) {
  await requireAdmin()
  const groupId = formData.get('groupId') as string

  if (groupId) {
    await query(`DELETE FROM groups WHERE id = $1`, [groupId])
  }

  revalidatePath('/admin')
}
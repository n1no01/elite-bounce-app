import { redirect } from 'next/navigation'
import { query } from '../lib/db'
import { getAdminSession, getAthleteSession } from '../lib/auth'
import { deleteExercise } from '../admin/actions' // Prilagodi import akcije
import { ExercisesClient } from '../components/ExercisesClient' // Import nove klijentske komponente

interface Exercise {
  id: string
  title: string
  description: string | null
  video_url: string
  created_at: string
}

export default async function ExercisesPage() {
  const isAdmin = !!(await getAdminSession())
  const isAthlete = !!(await getAthleteSession())

  if (!isAdmin && !isAthlete) {
    redirect('/login')
  }

  let exercises: Exercise[] = []
  try {
    const exercisesResult = await query<Exercise>('SELECT * FROM exercises ORDER BY created_at DESC')
    exercises = exercisesResult.rows
  } catch (e) {
    console.error('Greška pri učitavanju vježbi:', e)
    exercises = []
  }

  return (
    <ExercisesClient
      initialExercises={exercises}
      isAdmin={isAdmin}
      deleteExercise={deleteExercise}
    />
  )
}
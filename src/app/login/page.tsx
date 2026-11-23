import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { query } from '../lib/db'
import { setSessionCookie } from '../lib/auth'
import { getClientIp, isRateLimited, registerAttempt } from '../lib/rate-limit'
import { normalizeEmail } from '../lib/security'
import bcrypt from 'bcryptjs'

// Služi da bcrypt.compare traje isto i kad nalog ne postoji (otežava otkrivanje postojećih emailova)
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10)

const WINDOW_SECONDS = 15 * 60
const MAX_ATTEMPTS_PER_IP = 30
const MAX_ATTEMPTS_PER_ACCOUNT = 8

async function handleLogin(formData: FormData) {
  'use server'
  const identifier = normalizeEmail(formData.get('identifier'))
  const passwordInput = (formData.get('password') as string) ?? ''
  const rememberMe = formData.get('remember_me') === 'on'

  if (!identifier || !passwordInput) {
    redirect('/login?error=true')
  }

  const ip = await getClientIp()
  const ipKey = `login:ip:${ip}`
  const accountKey = `login:acc:${identifier}`

  if (
    (await isRateLimited(ipKey, MAX_ATTEMPTS_PER_IP, WINDOW_SECONDS)) ||
    (await isRateLimited(accountKey, MAX_ATTEMPTS_PER_ACCOUNT, WINDOW_SECONDS))
  ) {
    redirect('/login?error=limit')
  }

  // Prijava je ISKLJUČIVO preko emaila (nema više pretrage po imenu / ILIKE wildcarda)
  const result = await query<{ id: string; password: string | null }>(
    'SELECT id, password FROM athletes WHERE LOWER(email) = $1 LIMIT 1',
    [identifier]
  )
  const athlete = result.rows[0]

  let isValidPassword = false
  if (athlete?.password) {
    isValidPassword = await bcrypt.compare(passwordInput, athlete.password)
    // Kompatibilnost: ranije se lozinka trimala prije heširanja
    if (!isValidPassword && passwordInput !== passwordInput.trim()) {
      isValidPassword = await bcrypt.compare(passwordInput.trim(), athlete.password)
    }
  } else {
    // Nalog ne postoji ili nema lozinku -> nikad se ne prijavljuje, ali trošimo isto vrijeme
    await bcrypt.compare(passwordInput, DUMMY_HASH)
  }

  if (!athlete || !isValidPassword) {
    await registerAttempt(ipKey)
    await registerAttempt(accountKey)
    redirect('/login?error=true')
  }

  // 30 dana ako je štiklirano, inače 7 dana
  const maxAge = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7
  await setSessionCookie('athlete', athlete.id, maxAge)

  redirect(`/portal/${athlete.id}`)
}

interface PageProps {
  searchParams: Promise<{ error?: string }>
}

export default async function LoginPage({ searchParams }: PageProps) {
  const params = await searchParams
  const hasError = params.error === 'true'
  const isLimited = params.error === 'limit'

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#f5f5f5] flex flex-col justify-between selection:bg-[#d4af37] selection:text-black">
      {/* GORNJA NAVIGACIJA */}
      <header className="w-full border-b border-[#1f1f1f] bg-[#0a0a0a]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center group py-2">
            <Image 
              src="/logo.png" 
              alt="Elite Bounce Logo" 
              width={400} 
              height={150} 
              priority 
              className="h-16 w-auto object-contain"
            />
          </Link>
          <Link 
            href="/" 
            className="text-xs font-mono uppercase tracking-wider text-gray-400 hover:text-[#d4af37] transition-colors"
          >
            &larr; Nazad na početnu
          </Link>
        </div>
      </header>

      {/* GLAVNI SADRŽAJ - LOGIN FORMA */}
      <main className="flex-grow flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-[#121212] border border-[#1f1f1f] rounded-2xl p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#d4af37]/10 rounded-full blur-3xl pointer-events-none"></div>

          <div className="text-center mb-8">
            <span className="text-[#d4af37] font-mono text-[10px] sm:text-xs font-bold tracking-widest uppercase bg-[#d4af37]/10 px-3 py-1 rounded border border-[#d4af37]/20 inline-block mb-3">
              ELITE BOUNCE
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
              PRIJAVI SE
            </h1>
          </div>

          {hasError && (
            <div className="mb-6 bg-red-950/40 border border-red-900/50 p-3 rounded-lg text-red-400 text-xs font-mono text-center">
              Pogrešni pristupni podaci. Provjeri email i šifru.
            </div>
          )}

          {isLimited && (
            <div className="mb-6 bg-red-950/40 border border-red-900/50 p-3 rounded-lg text-red-400 text-xs font-mono text-center">
              Previše neuspjelih pokušaja. Pokušaj ponovo za 15 minuta.
            </div>
          )}

          <form action={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-gray-300 mb-2">
                Email
              </label>
              <input 
                type="email" 
                name="identifier"
                required
                autoComplete="email"
                placeholder="Unesi svoj email..."
                className="w-full bg-[#0a0a0a] border border-[#1f1f1f] rounded-lg px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#d4af37] transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-gray-300">
                  Lozinka
                </label>
              </div>
              <input 
                type="password" 
                name="password"
                required
                autoComplete="current-password"
                placeholder="Unesi svoju lozinku..."
                className="w-full bg-[#0a0a0a] border border-[#1f1f1f] rounded-lg px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#d4af37] transition-colors"
              />
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <label className="flex items-center space-x-2 text-gray-400 cursor-pointer">
                <input 
                  type="checkbox" 
                  name="remember_me" 
                  className="rounded border-[#1f1f1f] bg-[#0a0a0a] text-[#d4af37] focus:ring-0 cursor-pointer"
                />
                <span>Zapamti me</span>
              </label>
              <Link 
                href="/forgot-password" 
                className="text-gray-400 hover:text-[#d4af37] transition-colors"
              >
                Zaboravili ste lozinku?
              </Link>
            </div>

            <button 
              type="submit"
              className="w-full bg-[#d4af37] text-black font-display text-xs font-bold uppercase tracking-widest py-3.5 rounded-lg hover:bg-yellow-600 transition-all shadow-lg shadow-[#d4af37]/10 mt-2 cursor-pointer"
            >
              Prijavi se
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-gray-500 font-mono">
            Nemate nalog?{' '}
            <Link href="/register" className="text-[#d4af37] hover:underline">
              Registrujte se ovdje
            </Link>
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#1f1f1f] py-6 text-center text-xs text-gray-600">
        <p>&copy; {new Date().getFullYear()} Elite Bounce. Sva prava zadržana.</p>
      </footer>
    </div>
  )
}
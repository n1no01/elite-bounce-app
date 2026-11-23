import { redirect } from 'next/navigation'
import { setSessionCookie, ADMIN_SESSION_MAX_AGE } from '../../lib/auth'
import { getClientIp, isRateLimited, registerAttempt } from '../../lib/rate-limit'
import { safeEqual } from '../../lib/security'

async function handleLogin(formData: FormData) {
  'use server'
  const password = (formData.get('password') as string) ?? ''
  const expected = process.env.ADMIN_PASSWORD

  const ip = await getClientIp()
  const key = `admin-login:ip:${ip}`

  if (await isRateLimited(key, 10, 15 * 60)) {
    redirect('/admin/login?error=limit')
  }

  if (!expected || !password || !safeEqual(password, expected)) {
    await registerAttempt(key)
    redirect('/admin/login?error=true')
  }

  await setSessionCookie('admin', 'admin', ADMIN_SESSION_MAX_AGE)
  redirect('/admin')
}

interface PageProps {
  searchParams: Promise<{ error?: string }>
}

export default async function AdminLoginPage({ searchParams }: PageProps) {
  const { error } = await searchParams

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#f5f5f5] flex items-center justify-center p-4 font-sans">
      <div className="bg-[#121212] border border-[#1f1f1f] p-8 rounded-xl max-w-md w-full">
        <span className="text-[#d4af37] font-mono text-xs font-bold uppercase tracking-widest block mb-2">RESTRICTED AREA</span>
        <h1 className="font-display text-2xl font-black uppercase text-white mb-6">Admin Prijava</h1>

        {error === 'true' && (
          <div className="mb-4 bg-red-950/40 border border-red-900/50 p-3 rounded text-red-400 text-xs font-mono text-center">
            Pogrešna lozinka.
          </div>
        )}
        {error === 'limit' && (
          <div className="mb-4 bg-red-950/40 border border-red-900/50 p-3 rounded text-red-400 text-xs font-mono text-center">
            Previše neuspjelih pokušaja. Pokušaj ponovo za 15 minuta.
          </div>
        )}

        <form action={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-mono text-gray-400 mb-1 uppercase">Lozinka</label>
            <input 
              type="password" 
              name="password" 
              required
              autoComplete="current-password"
              className="w-full bg-[#0a0a0a] border border-[#1f1f1f] rounded p-3 text-sm text-white focus:border-[#d4af37] outline-none"
              placeholder="Unesi admin šifru..."
            />
          </div>
          <button type="submit" className="w-full bg-[#d4af37] text-black font-display font-bold uppercase tracking-wider py-3 rounded hover:bg-yellow-600 transition-all text-xs cursor-pointer">
            Prijavi se
          </button>
        </form>
      </div>
    </div>
  )
}

interface CredentialsFormProps {
  currentEmail: string | null
  updateCredentials: (formData: FormData) => void | Promise<void>
  status?: string
  readOnly?: boolean
}

const MESSAGES: Record<string, { type: 'ok' | 'error'; text: string }> = {
  ok: { type: 'ok', text: 'Podaci su uspješno sačuvani.' },
  invalid_email: { type: 'error', text: 'Email adresa nije ispravna.' },
  email_taken: { type: 'error', text: 'Ta email adresa se već koristi.' },
  weak_password: { type: 'error', text: 'Lozinka mora imati između 8 i 72 znaka.' },
}

export default function CredentialsForm({ currentEmail, updateCredentials, status, readOnly }: CredentialsFormProps) {
  if (readOnly) return null
  const msg = status ? MESSAGES[status] : undefined

  return (
    <div className="bg-[#121212] border border-[#1f1f1f] rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="border-b border-[#1f1f1f] pb-4">
        <h2 className="font-display text-xl font-bold uppercase text-white mt-1">Izmjena Pristupnih Podataka</h2>
      </div>

      {msg && (
        <div className={`p-3 rounded-lg text-xs border font-medium ${
          msg.type === 'ok'
            ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
            : 'bg-rose-950/40 border-rose-500/50 text-rose-300'
        }`}>
          {msg.text}
        </div>
      )}

      <form action={updateCredentials} className="space-y-4 max-w-lg">
        <div>
          <label className="block text-xs font-mono text-gray-400 mb-1 uppercase">Email adresa</label>
          <input 
            type="email" 
            name="email" 
            defaultValue={currentEmail || ''} 
            required 
            autoComplete="email"
            className="w-full bg-[#0a0a0a] border border-[#1f1f1f] rounded-lg p-3 text-sm text-white focus:border-[#d4af37] outline-none" 
            placeholder="tvoj.email@domain.com"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-gray-400 mb-1 uppercase">Nova lozinka (ostavi prazno ako ne mijenjaš)</label>
          <input 
            type="password" 
            name="password" 
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            className="w-full bg-[#0a0a0a] border border-[#1f1f1f] rounded-lg p-3 text-sm text-white focus:border-[#d4af37] outline-none" 
            placeholder="Najmanje 8 znakova"
          />
        </div>
        <button 
          type="submit" 
          className="bg-[#d4af37] text-black font-display font-bold uppercase tracking-wider px-6 py-3 rounded-lg hover:bg-yellow-600 transition-all text-xs cursor-pointer"
        >
          Sačuvaj Nove Podatke
        </button>
      </form>
    </div>
  )
}

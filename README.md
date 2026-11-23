# Elite Bounce App

Next.js 16 + PostgreSQL (Neon) aplikacija za trenera i sportiste (portal, treninzi, testovi skoka, chat). Android aplikacija je Capacitor wrapper (`android/`).

## Pokretanje

```bash
npm ci
cp .env.example .env.local   # popuni vrijednosti
npm run dev
```

## Obavezne env varijable

Vidi `.env.example`. Najvažnije: `DATABASE_URL`, `SESSION_SECRET` (min. 32 znaka), `ADMIN_PASSWORD`, `RESEND_API_KEY`, `INQUIRY_NOTIFY_EMAIL`, `NEXT_PUBLIC_APP_URL`.

## Sigurnost (kratko)

- Sesije su potpisani (HMAC-SHA256) httpOnly kolačići (`src/app/lib/session.ts`, `auth.ts`); `src/proxy.ts` provjerava potpis za zaštićene rute.
- Svaka admin server akcija počinje s `await requireAdmin()`. Novu admin akciju uvijek zaštiti isto.
- Chat API određuje pošiljaoca iz sesije, nikad iz zahtjeva.
- Login, admin login, reset lozinke, kontakt i e-book forme imaju rate limit (tabela `rate_limits`).
- Lozinke: bcrypt, 8–72 znaka. Reset tokeni se čuvaju kao SHA-256 hash.

## Prelazak sa starije verzije

1. Napravi backup baze.
2. Postavi `SESSION_SECRET`, novi `ADMIN_PASSWORD`, `INQUIRY_NOTIFY_EMAIL`.
3. `DATABASE_URL=... node scripts/migrate-plaintext-passwords.mjs` pa isto s `--apply`.
4. (Opcionalno) pokreni `db/security.sql`.
5. Svi korisnici će se morati ponovo prijaviti (stari kolačići više ne važe).

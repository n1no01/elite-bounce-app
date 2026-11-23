# Sigurnosne ispravke

## Hitno
1. **Hardkodirana admin lozinka uklonjena** iz `login/page.tsx`. Admin se prijavljuje samo na `/admin/login` sa `ADMIN_PASSWORD` iz env-a (poređenje u konstantnom vremenu).
2. **Potpisane sesije** (HMAC-SHA256, istek) umjesto `admin_auth=true` i `athlete_session=<uuid>`. Fajlovi: `lib/session.ts`, `lib/auth.ts`. Nova obavezna env varijabla `SESSION_SECRET`.
3. **Sve admin server akcije** (`admin/actions.ts` + lokalne akcije u `admin/athletes/[id]/page.tsx`) počinju sa `await requireAdmin()`.
4. **`/api/messages` i `chat-actions.ts`**: obavezna sesija; sportista vidi/piše samo svoju prepisku; `sender` se određuje na serveru.
5. **IDOR u `updateCredentials`** zatvoren: ID dolazi iz sesije, ne iz forme. Dodana provjera jedinstvenosti emaila i validacija lozinke.
6. **Next.js 16.3.5 -> 16.4.6** + `npm audit fix` (0 ranjivosti u produkcijskim zavisnostima). `middleware.ts` -> `proxy.ts` (Next 16 konvencija) sa provjerom potpisa; `/portal/[id]` je dodatno zaštićen na nivou rute.

## Važno
- Login: nema rate limita -> dodan (po IP i po nalogu); prijava samo preko emaila (nema `ILIKE`/wildcard pretrage po imenu); nalozi bez lozinke se ne mogu prijaviti; plaintext fallback uklonjen (`scripts/migrate-plaintext-passwords.mjs`); uniformno vrijeme odgovora.
- Reset lozinke: token se u bazi čuva kao SHA-256 hash, jednokratan; rate limit po IP i emailu; email lowercase; link iz `NEXT_PUBLIC_APP_URL` (bez toga se ništa ne šalje).
- HTML injekcija u mailovima (`inquiry.ts`, `ebook.ts`, reset): sva korisnička polja su escape-ovana; spriječen header injection u subjectu; rate limit na kontakt i e-book forme.
- Validacija lozinke 8-72 znaka (registracija, reset, portal, admin); lozinka se više ne `trim()`-uje.
- `ninogor@gmail.com` -> env `INQUIRY_NOTIFY_EMAIL`.
- `/exercises`, `/leaderboard`: provjera potpisane sesije (proxy + stranica).
- `serverActions.bodySizeLimit` vraćen na zadano (1MB).
- `DELETE FROM workouts ... 30 dana` pri svakom učitavanju portala **uklonjeno** (gubitak historije kao nuspojava čitanja).
- Dodatno: hash lozinke se više ne učitava u admin/portal stranice, a `BirthdayBanner` (klijentska komponenta) je dobijao cijeli `athlete` objekt s hashom, pa sad dobija samo ime i datum rođenja. Prazni `catch` blokovi sada loguju grešku. Resend klijent se kreira lijeno (build ne pada bez ključa).

## Prije puštanja u produkciju
Pogledaj `README.md` -> "Prelazak sa starije verzije". Ukratko: backup, postavi `SESSION_SECRET`, **novi** `ADMIN_PASSWORD`, `INQUIRY_NOTIFY_EMAIL`, pokreni migraciju lozinki.

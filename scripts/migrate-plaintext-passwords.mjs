// Jednokratna migracija: heširaj lozinke koje su u bazi sačuvane kao običan tekst.
// Pošto login više NE podržava plaintext lozinke, ovo MORA proći prije puštanja ove verzije.
//
// Upotreba:
//   DATABASE_URL=postgres://... node scripts/migrate-plaintext-passwords.mjs          (samo prikaz)
//   DATABASE_URL=postgres://... node scripts/migrate-plaintext-passwords.mjs --apply  (stvarna izmjena)
//
// Prije --apply napravi backup baze.
import pg from 'pg'
import bcrypt from 'bcryptjs'

const apply = process.argv.includes('--apply')
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL nije postavljen.')
  process.exit(1)
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
const BCRYPT_RE = /^\$2[aby]\$\d{2}\$.{53}$/

try {
  const { rows } = await pool.query("SELECT id, full_name, password FROM athletes WHERE password IS NOT NULL AND password <> ''")
  const plain = rows.filter((r) => !BCRYPT_RE.test(r.password))
  console.log(`Ukupno sa lozinkom: ${rows.length}, neheširanih: ${plain.length}`)

  for (const r of plain) {
    console.log(`${apply ? 'Heširam' : 'Treba heširati'}: ${r.full_name} (${r.id})`)
    if (apply) {
      const hash = await bcrypt.hash(r.password, 10)
      await pool.query('UPDATE athletes SET password = $1 WHERE id = $2', [hash, r.id])
    }
  }
  if (!apply && plain.length) console.log('\nPokreni ponovo sa --apply da primijeniš izmjene.')

  // Stari reset tokeni su bili u plaintextu; poništi ih (novi se čuvaju kao SHA-256 hash)
  if (apply) {
    const res = await pool.query('UPDATE athletes SET reset_token = NULL, reset_token_expires = NULL WHERE reset_token IS NOT NULL')
    console.log(`Poništeno starih reset tokena: ${res.rowCount}`)
  }
} finally {
  await pool.end()
}

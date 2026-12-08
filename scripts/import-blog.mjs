// Jednokratni uvoz članaka iz Ghosta (pretvorenih u Markdown) u tabelu blog_posts.
// Pokretanje:  DATABASE_URL="postgres://..." node scripts/import-blog.mjs
// Sigurno je pokrenuti više puta: postojeći slugovi se preskaču, ništa se ne prepisuje.
import fs from 'node:fs'
import pg from 'pg'

const url = process.env.DATABASE_URL
if (!url) { console.error('Postavi DATABASE_URL.'); process.exit(1) }

const posts = JSON.parse(fs.readFileSync(new URL('./blog-posts.json', import.meta.url), 'utf8'))
const pool = new pg.Pool({ connectionString: url })

await pool.query(`CREATE TABLE IF NOT EXISTS blog_posts (
  id SERIAL PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL,
  content TEXT NOT NULL, cover_image TEXT, tags TEXT[] NOT NULL DEFAULT '{}',
  published BOOLEAN NOT NULL DEFAULT FALSE, published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`)
await pool.query('CREATE INDEX IF NOT EXISTS blog_posts_published_idx ON blog_posts (published, published_at DESC)')

let added = 0, skipped = 0
for (const p of posts) {
  const r = await pool.query(
    `INSERT INTO blog_posts (slug, title, description, content, cover_image, tags, published, published_at, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     ON CONFLICT (slug) DO NOTHING`,
    [p.slug, p.title, p.description, p.content, p.cover_image, p.tags, p.published,
     p.published ? p.published_at : null, p.created_at, p.updated_at]
  )
  if (r.rowCount) added++; else skipped++
}
console.log(`Uvezeno: ${added}, preskočeno (već postoje): ${skipped}`)
await pool.end()

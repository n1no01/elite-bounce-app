import { query } from './db'

export interface BlogPost {
  id: number
  slug: string
  title: string
  description: string
  content: string
  cover_image: string | null
  tags: string[]
  published: boolean
  published_at: Date | null
  created_at: Date
  updated_at: Date
}

export type BlogSummary = Omit<BlogPost, 'content'>

export interface BlogInput {
  slug: string
  title: string
  description: string
  content: string
  cover_image: string | null
  tags: string[]
  published: boolean
}

export const BLOG_BASE = 'https://elitebounce.fit'

// Tabela se kreira sama (kao rate_limits); isti SQL je u docs/blog.sql.
let tableReady: Promise<void> | null = null
function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = (async () => {
      await query(
        `CREATE TABLE IF NOT EXISTS blog_posts (
           id           SERIAL PRIMARY KEY,
           slug         TEXT UNIQUE NOT NULL,
           title        TEXT NOT NULL,
           description  TEXT NOT NULL,
           content      TEXT NOT NULL,
           cover_image  TEXT,
           tags         TEXT[] NOT NULL DEFAULT '{}',
           published    BOOLEAN NOT NULL DEFAULT FALSE,
           published_at TIMESTAMPTZ,
           created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
           updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
         )`
      )
      await query(
        `CREATE INDEX IF NOT EXISTS blog_posts_published_idx ON blog_posts (published, published_at DESC)`
      )
    })().catch((err) => {
      tableReady = null
      throw err
    })
  }
  return tableReady
}

const MONTHS = [
  'januar', 'februar', 'mart', 'april', 'maj', 'juni',
  'juli', 'august', 'septembar', 'oktobar', 'novembar', 'decembar',
]

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return ''
  const date = typeof d === 'string' ? new Date(d) : d
  if (Number.isNaN(date.getTime())) return ''
  // Datum prema sarajevskom vremenu, ne prema vremenu servera.
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Sarajevo', day: 'numeric', month: 'numeric', year: 'numeric',
  }).formatToParts(date)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  return `${get('day')}. ${MONTHS[get('month') - 1]} ${get('year')}.`
}

export function toIso(d: Date | string | null | undefined): string | undefined {
  if (!d) return undefined
  const date = typeof d === 'string' ? new Date(d) : d
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export function readingMinutes(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 200))
}

export function isValidSlug(slug: string): boolean {
  return slug.length > 0 && slug.length <= 160 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
}

export function isSafeImageUrl(url: string): boolean {
  return /^(https:\/\/|\/)[^\s]+$/i.test(url) && !url.startsWith('//')
}

export function parseTags(raw: string): string[] {
  const seen = new Set<string>()
  for (const t of raw.split(',')) {
    const tag = t.trim().replace(/\s+/g, ' ')
    if (tag && tag.length <= 40) seen.add(tag)
  }
  return [...seen].slice(0, 8)
}

export function validateBlogInput(v: Partial<BlogInput>): string | null {
  if (!v.title || !v.title.trim() || v.title.length > 200) return 'Naslov je obavezan (do 200 znakova).'
  if (!v.slug || !isValidSlug(v.slug)) return 'Slug smije imati samo mala slova, brojke i crtice.'
  if (!v.description || !v.description.trim() || v.description.length > 320) return 'Opis je obavezan (do 320 znakova).'
  if (!v.content || !v.content.trim() || v.content.length > 100000) return 'Tekst je obavezan (do 100 000 znakova).'
  if (v.cover_image && !isSafeImageUrl(v.cover_image)) return 'Naslovna slika mora biti https:// adresa ili putanja koja počinje s /.'
  return null
}

const SUMMARY_COLS = 'id, slug, title, description, cover_image, tags, published, published_at, created_at, updated_at'

// Javne stranice ne smiju pasti ako baza nije dostupna.
export async function getPublishedPosts(): Promise<BlogSummary[]> {
  try {
    await ensureTable()
    const r = await query<BlogSummary>(
      `SELECT ${SUMMARY_COLS} FROM blog_posts
       WHERE published = TRUE ORDER BY published_at DESC, id DESC`
    )
    return r.rows
  } catch (error) {
    console.error('Blog: čitanje članaka nije uspjelo:', error)
    return []
  }
}

export async function getPublishedPost(slug: string): Promise<BlogPost | null> {
  if (!isValidSlug(slug)) return null
  try {
    await ensureTable()
    const r = await query<BlogPost>(
      'SELECT * FROM blog_posts WHERE slug = $1 AND published = TRUE', [slug]
    )
    return r.rows[0] || null
  } catch (error) {
    console.error('Blog: čitanje članka nije uspjelo:', error)
    return null
  }
}

// ---- Admin ----

export class BlogError extends Error {}

function mapDbError(error: unknown): never {
  if ((error as { code?: string })?.code === '23505') throw new BlogError('Članak s ovim slugom već postoji.')
  throw error
}

export async function listAllPosts(): Promise<BlogSummary[]> {
  await ensureTable()
  const r = await query<BlogSummary>(
    `SELECT ${SUMMARY_COLS} FROM blog_posts ORDER BY COALESCE(published_at, created_at) DESC, id DESC`
  )
  return r.rows
}

export async function getPostById(id: number): Promise<BlogPost | null> {
  await ensureTable()
  const r = await query<BlogPost>('SELECT * FROM blog_posts WHERE id = $1', [id])
  return r.rows[0] || null
}

export async function createPost(input: BlogInput): Promise<BlogPost> {
  try {
    await ensureTable()
    const r = await query<BlogPost>(
      `INSERT INTO blog_posts (slug, title, description, content, cover_image, tags, published, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $7 THEN NOW() ELSE NULL END)
       RETURNING *`,
      [input.slug, input.title.trim(), input.description.trim(), input.content, input.cover_image, input.tags, input.published]
    )
    return r.rows[0]
  } catch (error) {
    return mapDbError(error)
  }
}

// Datum objave se postavlja pri prvom objavljivanju i ne mijenja se kasnije.
export async function updatePost(id: number, input: BlogInput): Promise<{ post: BlogPost; oldSlug: string } | null> {
  try {
    await ensureTable()
    const old = await query<{ slug: string }>('SELECT slug FROM blog_posts WHERE id = $1', [id])
    if (old.rows.length === 0) return null
    const r = await query<BlogPost>(
      `UPDATE blog_posts
       SET slug = $1, title = $2, description = $3, content = $4, cover_image = $5, tags = $6, published = $7,
           published_at = CASE WHEN $7 AND published_at IS NULL THEN NOW() ELSE published_at END,
           updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
      [input.slug, input.title.trim(), input.description.trim(), input.content, input.cover_image, input.tags, input.published, id]
    )
    return { post: r.rows[0], oldSlug: old.rows[0].slug }
  } catch (error) {
    return mapDbError(error)
  }
}

export async function deletePost(id: number): Promise<string | null> {
  await ensureTable()
  const r = await query<{ slug: string }>('DELETE FROM blog_posts WHERE id = $1 RETURNING slug', [id])
  return r.rows[0]?.slug || null
}

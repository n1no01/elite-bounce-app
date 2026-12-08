import type { Metadata } from 'next'
import Link from 'next/link'
import BlogShell from '../components/BlogShell'
import BlogCover from '../components/BlogCover'
import { BLOG_BASE, formatDate, getPublishedPosts, toIso } from '../lib/blog'

export const revalidate = 3600

const TITLE = 'Blog o treningu vertikalnog skoka'
const DESCRIPTION = 'Znanje o treningu, biomehanici i sportskim performansama. Cilj nam je pomoći sportistima i trenerima da razumiju zašto nešto rade, a ne samo kako.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${BLOG_BASE}/blog`, types: { 'application/rss+xml': `${BLOG_BASE}/blog/rss.xml` } },
  openGraph: { title: `${TITLE} | Elite Bounce`, description: DESCRIPTION, url: `${BLOG_BASE}/blog`, siteName: 'Elite Bounce', locale: 'bs_BA', type: 'website' },
}

export default async function BlogIndexPage() {
  const posts = await getPublishedPosts()

  return (
    <BlogShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <header className="max-w-3xl mb-12">
          <span className="text-[#d4af37] font-mono text-xs font-bold uppercase tracking-widest">Blog</span>
          <h1 className="mt-2 text-4xl sm:text-5xl font-black uppercase tracking-tight text-white">Trening vertikalnog skoka</h1>
          <p className="mt-4 text-neutral-400 leading-relaxed">{DESCRIPTION}</p>
        </header>

        {posts.length === 0 ? (
          <p className="text-neutral-500 text-sm">Članci uskoro.</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p, idx) => (
              <li key={p.id}>
                <Link href={`/blog/${p.slug}`} className="group block h-full rounded-2xl border border-[#1f1f1f] bg-[#111] overflow-hidden hover:border-[#d4af37]/50 transition-colors">
                  <div className="relative aspect-[16/9] bg-[#161616]">
                    {p.cover_image && <BlogCover src={p.cover_image} alt="" priority={idx < 3} sizes="(min-width: 1024px) 384px, (min-width: 640px) 50vw, 100vw" />}
                  </div>
                  <div className="p-5">
                    {p.tags[0] && <span className="text-[10px] font-bold uppercase tracking-widest text-[#d4af37]">{p.tags[0]}</span>}
                    <h2 className="mt-1 text-lg font-bold leading-snug text-white group-hover:text-[#d4af37] transition-colors">{p.title}</h2>
                    <p className="mt-2 text-sm text-neutral-400 leading-relaxed line-clamp-3">{p.description}</p>
                    <time dateTime={toIso(p.published_at)} className="mt-4 block text-xs text-neutral-500">{formatDate(p.published_at)}</time>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </BlogShell>
  )
}

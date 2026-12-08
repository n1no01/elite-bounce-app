import Link from 'next/link'
import BlogCover from './BlogCover'
import BlogMarkdown from './BlogMarkdown'
import { formatDate, readingMinutes, toIso, type BlogPost } from '../lib/blog'

export default function BlogArticle({ post, preview = false }: { post: BlogPost; preview?: boolean }) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
      <nav aria-label="Navigacija" className="text-xs text-neutral-500 mb-8">
        <Link href="/blog" className="hover:text-[#d4af37] transition-colors">← Blog</Link>
      </nav>

      <article>
        <header className="mb-10">
          {post.tags.length > 0 && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#d4af37]">{post.tags.join(' · ')}</p>
          )}
          <h1 className="mt-2 text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">{post.title}</h1>
          <p className="mt-4 text-xs text-neutral-500">
            Nino Herenda{' · '}
            <time dateTime={toIso(post.published_at)}>{preview && !post.published_at ? 'Nacrt' : formatDate(post.published_at)}</time>
            {' · '}
            {readingMinutes(post.content)} min čitanja
          </p>
        </header>

        {post.cover_image && (
          <div className="relative aspect-[16/9] mb-10 overflow-hidden rounded-2xl border border-[#1f1f1f] bg-[#111]">
            <BlogCover src={post.cover_image} alt={post.title} priority />
          </div>
        )}

        <BlogMarkdown content={post.content} />
      </article>

      <aside className="mt-16 rounded-2xl border border-[#d4af37]/30 bg-[#111] p-6">
        <p className="font-bold text-white">Želiš veći vertikalni skok?</p>
        <p className="mt-1 text-sm text-neutral-400 leading-relaxed">
          Preuzmi besplatni vodič o mehanici eksplozivnog odraza ili se javi za program prilagođen tebi.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/ebook" className="rounded-lg bg-[#d4af37] hover:bg-[#e6c24a] text-black text-xs font-bold uppercase tracking-wider px-4 py-2.5 transition-colors">
            Besplatni e-book
          </Link>
          <Link href="/#kontakt-forma" className="rounded-lg border border-[#2a2a2a] hover:border-[#d4af37]/60 text-neutral-200 text-xs font-bold uppercase tracking-wider px-4 py-2.5 transition-colors">
            Kontakt
          </Link>
        </div>
      </aside>
    </div>
  )
}

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '../../../lib/auth'
import { getPostById } from '../../../lib/blog'
import { deleteBlogPost, saveBlogPost } from '../actions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Uredi članak', robots: { index: false } }

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ saved?: string; error?: string }>
}

const field = 'w-full rounded-lg bg-[#0a0a0a] border border-[#2a2a2a] focus:border-[#d4af37] outline-none px-3 py-2.5 text-sm text-white placeholder:text-gray-600'
const label = 'block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5'

export default async function EditBlogPostPage({ params, searchParams }: Props) {
  await requireAdmin()
  const { id: idParam } = await params
  const { saved, error } = await searchParams

  const isNew = idParam === 'novi'
  const post = isNew ? null : await getPostById(Number(idParam))
  if (!isNew && !post) notFound()

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#f5f5f5] p-6 sm:p-10 font-sans">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="flex items-center justify-between gap-4">
          <div>
            <Link href="/admin/blog" className="text-xs text-gray-500 hover:text-white">← Svi članci</Link>
            <h1 className="mt-1 text-2xl font-black uppercase text-white">{isNew ? 'Novi članak' : 'Uredi članak'}</h1>
          </div>
          {post && (
            <div className="flex gap-2">
              <Link href={`/admin/blog/${post.id}/pregled`} target="_blank" className="border border-[#2a2a2a] text-gray-300 hover:text-white text-xs font-bold uppercase tracking-wider px-3 py-2 rounded">
                Pregled
              </Link>
              {post.published && (
                <Link href={`/blog/${post.slug}`} target="_blank" className="border border-[#d4af37]/40 text-[#d4af37] text-xs font-bold uppercase tracking-wider px-3 py-2 rounded">
                  Otvori ↗
                </Link>
              )}
            </div>
          )}
        </header>

        {saved && <p className="text-sm bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-3 rounded-lg">Sačuvano.</p>}
        {error && <p className="text-sm bg-red-500/10 border border-red-500/30 text-red-300 p-3 rounded-lg">{error}</p>}

        <form action={saveBlogPost} className="space-y-5 bg-[#121212] border border-[#1f1f1f] rounded-2xl p-5 sm:p-6">
          {post && <input type="hidden" name="id" value={post.id} />}

          <div>
            <label className={label} htmlFor="title">Naslov</label>
            <input id="title" name="title" required maxLength={200} defaultValue={post?.title ?? ''} className={field} />
          </div>

          <div>
            <label className={label} htmlFor="slug">Slug (adresa)</label>
            <input id="slug" name="slug" required maxLength={160} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={post?.slug ?? ''} placeholder="npr. kako-povecati-vertikalni-skok" className={field} />
            <p className="text-[11px] text-gray-600 mt-1">Mala slova, brojke i crtice. Nakon objave je ne mijenjaj, jer se mijenja link članka.</p>
          </div>

          <div>
            <label className={label} htmlFor="description">Opis za Google (do 320 znakova)</label>
            <textarea id="description" name="description" required maxLength={320} rows={3} defaultValue={post?.description ?? ''} className={field} />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="cover_image">Naslovna slika (URL)</label>
              <input id="cover_image" name="cover_image" defaultValue={post?.cover_image ?? ''} placeholder="https://… ili /blog/slika.jpg" className={field} />
            </div>
            <div>
              <label className={label} htmlFor="tags">Oznake (odvojene zarezom)</label>
              <input id="tags" name="tags" defaultValue={post?.tags.join(', ') ?? ''} placeholder="Trening, Pliometrija" className={field} />
            </div>
          </div>

          <div>
            <label className={label} htmlFor="content">Tekst (Markdown)</label>
            <textarea id="content" name="content" required rows={28} defaultValue={post?.content ?? ''} className={`${field} font-mono leading-relaxed`} />
            <p className="text-[11px] text-gray-600 mt-1">
              ## Naslov · ### Podnaslov · **podebljano** · *kurziv* · [tekst](https://…) · - stavka liste · 1. numerisana · &gt; citat · --- linija · ![opis](https://slika)
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" name="published" defaultChecked={post?.published ?? false} className="accent-[#d4af37] h-4 w-4" />
            Objavljeno (vidljivo na sajtu)
          </label>

          <div className="flex items-center justify-between pt-2">
            <button type="submit" className="bg-[#d4af37] hover:bg-[#e6c24a] text-black text-xs font-bold uppercase tracking-wider px-5 py-3 rounded transition-colors cursor-pointer">
              Sačuvaj
            </button>
          </div>
        </form>

        {post && (
          <form action={deleteBlogPost} className="flex justify-end">
            <input type="hidden" name="id" value={post.id} />
            <button type="submit" className="text-xs text-red-400 hover:text-red-300 underline cursor-pointer">
              Obriši članak
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

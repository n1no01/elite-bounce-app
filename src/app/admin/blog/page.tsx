import Link from 'next/link'
import { requireAdmin } from '../../lib/auth'
import { formatDate, listAllPosts } from '../../lib/blog'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Blog (admin)', robots: { index: false } }

export default async function AdminBlogPage() {
  await requireAdmin()
  const posts = await listAllPosts()
  const published = posts.filter((p) => p.published).length

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#f5f5f5] p-6 sm:p-10 font-sans">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="border-b border-[#1f1f1f] pb-6 flex items-center justify-between gap-4">
          <div>
            <Link href="/admin" className="text-xs text-gray-500 hover:text-white">← Admin</Link>
            <h1 className="mt-1 text-3xl font-black uppercase text-white">Blog</h1>
            <p className="text-xs text-gray-500 mt-1">{published} objavljeno · {posts.length - published} skica</p>
          </div>
          <Link href="/admin/blog/novi" className="bg-[#d4af37] hover:bg-[#e6c24a] text-black text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded transition-colors">
            Novi članak
          </Link>
        </header>

        <ul className="divide-y divide-[#1f1f1f] border border-[#1f1f1f] rounded-2xl bg-[#121212]">
          {posts.length === 0 && <li className="p-6 text-sm text-gray-500">Još nema članaka.</li>}
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/blog/${p.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-[#161616] transition-colors">
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">{p.title}</p>
                  <p className="text-xs text-gray-500 truncate">/blog/{p.slug}</p>
                </div>
                <div className="shrink-0 text-right">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded border ${p.published ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' : 'text-amber-400 border-amber-500/30 bg-amber-500/10'}`}>
                    {p.published ? 'Objavljeno' : 'Skica'}
                  </span>
                  <p className="text-[11px] text-gray-500 mt-1">{formatDate(p.published_at ?? p.created_at)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

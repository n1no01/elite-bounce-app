import { notFound } from 'next/navigation'
import BlogShell from '../../../../components/BlogShell'
import BlogArticle from '../../../../components/BlogArticle'
import { requireAdmin } from '../../../../lib/auth'
import { getPostById } from '../../../../lib/blog'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Pregled članka', robots: { index: false, follow: false } }

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params
  const post = await getPostById(Number(id))
  if (!post) notFound()
  return (
    <BlogShell>
      <p className="bg-amber-500/10 border-b border-amber-500/30 text-amber-300 text-xs text-center py-2">
        Pregled {post.published ? '(članak je objavljen)' : '(skica, javno nije vidljiva)'}
      </p>
      <BlogArticle post={post} preview />
    </BlogShell>
  )
}

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import BlogShell from '../../components/BlogShell'
import BlogArticle from '../../components/BlogArticle'
import { BLOG_BASE, getPublishedPost, toIso } from '../../lib/blog'

export const revalidate = 3600

type Props = { params: Promise<{ slug: string }> }

function absoluteImage(src: string | null): string {
  if (!src) return `${BLOG_BASE}/android-chrome-512x512.png`
  return src.startsWith('/') ? `${BLOG_BASE}${src}` : src
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const post = await getPublishedPost(slug)
  if (!post) return { title: 'Članak nije pronađen', robots: { index: false } }

  const url = `${BLOG_BASE}/blog/${post.slug}`
  const image = absoluteImage(post.cover_image)
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url },
    openGraph: {
      title: post.title,
      description: post.description,
      url,
      siteName: 'Elite Bounce',
      locale: 'bs_BA',
      type: 'article',
      publishedTime: toIso(post.published_at),
      modifiedTime: toIso(post.updated_at),
      authors: ['Nino Herenda'],
      images: [{ url: image, alt: post.title }],
    },
    twitter: { card: 'summary_large_image', title: post.title, description: post.description, images: [image] },
  }
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params
  const post = await getPublishedPost(slug)
  if (!post) notFound()

  const url = `${BLOG_BASE}/blog/${post.slug}`
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.description,
    mainEntityOfPage: url,
    url,
    inLanguage: 'bs',
    datePublished: toIso(post.published_at),
    dateModified: toIso(post.updated_at),
    image: absoluteImage(post.cover_image),
    keywords: post.tags.length ? post.tags.join(', ') : undefined,
    author: { '@type': 'Person', name: 'Nino Herenda', url: BLOG_BASE },
    publisher: {
      '@type': 'Organization',
      name: 'Elite Bounce',
      url: BLOG_BASE,
      logo: { '@type': 'ImageObject', url: `${BLOG_BASE}/android-chrome-512x512.png` },
    },
  }

  return (
    <BlogShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <BlogArticle post={post} />
    </BlogShell>
  )
}

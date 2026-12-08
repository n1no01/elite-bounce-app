import { BLOG_BASE, getPublishedPosts } from '../../lib/blog'

export const revalidate = 3600

const xml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export async function GET() {
  const posts = (await getPublishedPosts()).slice(0, 30)
  const items = posts
    .map((p) => `
    <item>
      <title>${xml(p.title)}</title>
      <link>${BLOG_BASE}/blog/${p.slug}</link>
      <guid isPermaLink="true">${BLOG_BASE}/blog/${p.slug}</guid>
      <pubDate>${new Date(p.published_at ?? p.created_at).toUTCString()}</pubDate>
      <description>${xml(p.description)}</description>
    </item>`)
    .join('')

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Elite Bounce Blog</title>
    <link>${BLOG_BASE}/blog</link>
    <description>Znanje o treningu, biomehanici i sportskim performansama.</description>
    <language>bs</language>${items}
  </channel>
</rss>`

  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })
}

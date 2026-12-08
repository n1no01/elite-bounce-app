'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin } from '../../lib/auth'
import {
  BlogError, createPost, deletePost, parseTags, updatePost, validateBlogInput, type BlogInput,
} from '../../lib/blog'

function readInput(formData: FormData): BlogInput {
  const cover = String(formData.get('cover_image') ?? '').trim()
  return {
    slug: String(formData.get('slug') ?? '').trim().toLowerCase(),
    title: String(formData.get('title') ?? ''),
    description: String(formData.get('description') ?? ''),
    content: String(formData.get('content') ?? ''),
    cover_image: cover || null,
    tags: parseTags(String(formData.get('tags') ?? '')),
    published: formData.get('published') === 'on',
  }
}

function revalidateBlog(...slugs: (string | null | undefined)[]) {
  revalidatePath('/blog')
  revalidatePath('/blog/rss.xml')
  revalidatePath('/sitemap.xml')
  for (const s of slugs) if (s) revalidatePath(`/blog/${s}`)
}

export async function saveBlogPost(formData: FormData) {
  await requireAdmin()
  const idRaw = String(formData.get('id') ?? '')
  const id = idRaw ? Number(idRaw) : null
  const input = readInput(formData)

  const back = (msg: string): never => redirect(`/admin/blog/${id ?? 'novi'}?error=${encodeURIComponent(msg)}`)

  const invalid = validateBlogInput(input)
  if (invalid) back(invalid)

  let savedId: number
  try {
    if (id) {
      const res = await updatePost(id, input)
      if (!res) back('Članak nije pronađen.')
      savedId = id
      revalidateBlog(res!.oldSlug, input.slug)
    } else {
      const post = await createPost(input)
      savedId = post.id
      revalidateBlog(post.slug)
    }
  } catch (e) {
    if (e instanceof BlogError) back(e.message)
    throw e
  }
  redirect(`/admin/blog/${savedId}?saved=1`)
}

export async function deleteBlogPost(formData: FormData) {
  await requireAdmin()
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id)) return
  const slug = await deletePost(id)
  revalidateBlog(slug)
  redirect('/admin/blog')
}

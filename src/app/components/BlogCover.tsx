import Image from 'next/image'

const OPTIMIZED_HOSTS = ['images.unsplash.com', 'digitalpress.fra1.cdn.digitaloceanspaces.com', 'images.pexels.com']

// Slike s poznatih hostova idu kroz next/image (optimizacija), ostale kao obična slika.
export default function BlogCover({ src, alt, priority = false, className = '', sizes }: {
  src: string; alt: string; priority?: boolean; className?: string; sizes?: string
}) {
  let optimized = src.startsWith('/')
  if (!optimized) {
    try { optimized = OPTIMIZED_HOSTS.includes(new URL(src).hostname) } catch { optimized = false }
  }
  if (optimized) {
    return <Image src={src} alt={alt} fill priority={priority} sizes={sizes ?? '(min-width: 768px) 768px, 100vw'} className={`object-cover ${className}`} />
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={priority ? 'eager' : 'lazy'} className={`absolute inset-0 h-full w-full object-cover ${className}`} />
}

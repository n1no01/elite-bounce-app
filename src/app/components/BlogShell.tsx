import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'

export default function BlogShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#0a0a0a] text-[#f5f5f5] font-sans antialiased selection:bg-[#d4af37] selection:text-black">
      <header className="border-b border-[#1f1f1f] bg-[#0a0a0a]/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center">
            <Image src="/logo.png" alt="Elite Bounce" width={200} height={50} priority className="h-12 w-auto object-contain" />
          </Link>
          <nav className="flex items-center gap-6 text-xs font-semibold uppercase tracking-wider">
            <Link href="/blog" className="text-[#d4af37]">Blog</Link>
            <Link href="/ebook" className="text-gray-400 hover:text-[#d4af37] transition-colors">E-book</Link>
            <Link href="/" className="text-gray-400 hover:text-[#d4af37] transition-colors">Početna</Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-[#1f1f1f] py-10 text-center text-xs text-gray-500">
        <p>&copy; {new Date().getFullYear()} ELITE BOUNCE. Sva prava zadržana.</p>
      </footer>
    </div>
  )
}

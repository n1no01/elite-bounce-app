import type { ReactNode } from 'react'

// Mali Markdown prikaz bez vanjskih paketa. Ne koristi dangerouslySetInnerHTML:
// sav tekst se renderuje kao React čvorovi, pa se HTML iz članka nikad ne izvršava.
// Podržano: # naslovi, odlomci, **podebljano**, *kurziv*, `kod`, [link](url), slike ![opis](url),
// liste (- i 1., i ugniježdene), citati (>), tabele, linija (---) i blokovi koda (```).

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function safeHref(url: string): string | null {
  return /^(https?:\/\/|mailto:|\/|#)/i.test(url) ? url : null
}

function safeSrc(url: string): string | null {
  return /^(https:\/\/|\/(?!\/))\S+$/i.test(url) ? url : null
}

function isExternal(url: string): boolean {
  return /^https?:\/\//i.test(url) && !/^https?:\/\/(www\.|blog\.)?elitebounce\.fit(\/|$)/i.test(url)
}

// Markdown izvozi (npr. iz Ghosta) escapuju znakove kao \- ili \. ; čuvamo ih kao privatne znakove dok traje parsiranje.
const ESCAPABLE = /\\([\\`*_{}[\]()#+\-.!|>~])/g
const esc = (s: string) => s.replace(ESCAPABLE, (_, c: string) => String.fromCharCode(0xe000 + c.charCodeAt(0)))
const unesc = (s: string) => s.replace(/[\uE000-\uE0FF]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xe000))

const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g

function renderInline(raw: string, keyPrefix = 'i'): ReactNode[] {
  const text = esc(raw)
  const out: ReactNode[] = []
  let last = 0
  let n = 0
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0
    if (idx > last) out.push(unesc(text.slice(last, idx)))
    const tok = m[0]
    const key = `${keyPrefix}-${n++}`
    if (tok.startsWith('**')) {
      out.push(<strong key={key} className="font-semibold text-white">{renderInline(unesc(tok.slice(2, -2)), key)}</strong>)
    } else if (tok.startsWith('`')) {
      out.push(<code key={key} className="px-1.5 py-0.5 rounded bg-[#1a1a1a] text-[#d4af37] text-[0.9em]">{unesc(tok.slice(1, -1))}</code>)
    } else if (tok.startsWith('[')) {
      const close = tok.indexOf('](')
      const label = unesc(tok.slice(1, close))
      const href = safeHref(unesc(tok.slice(close + 2, -1)))
      if (href) {
        out.push(
          <a
            key={key}
            href={href}
            className="text-[#d4af37] underline underline-offset-2 hover:text-[#f0cf5d]"
            {...(isExternal(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {label}
          </a>
        )
      } else {
        out.push(label)
      }
    } else {
      out.push(<em key={key}>{renderInline(unesc(tok.slice(1, -1)), key)}</em>)
    }
    last = idx + tok.length
  }
  if (last < text.length) out.push(unesc(text.slice(last)))
  return out
}

const RE_HEADING = /^(#{1,4})\s+(.*)$/
const RE_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/
const RE_HR = /^\s*(---+|\*\*\*+)\s*$/
const RE_QUOTE = /^\s*>\s?(.*)$/
const RE_FENCE = /^\s*```/
const RE_IMAGE = /^\s*!\[([^\]]*)\]\((\S+?)(?:\s+"[^"]*")?\)\s*$/
const RE_TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/

const indentOf = (line: string) => line.match(/^[ \t]*/)![0].replace(/\t/g, '    ').length
const isOrdered = (marker: string) => /\d/.test(marker)

function splitRow(line: string): string[] {
  const t = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return t.split(/(?<!\\)\|/).map((c) => c.trim())
}

function isTableStart(lines: string[], i: number): boolean {
  return i + 1 < lines.length && lines[i].includes('|') && RE_TABLE_SEP.test(lines[i + 1]) && lines[i + 1].includes('-')
}

function startsBlock(lines: string[], i: number): boolean {
  const line = lines[i]
  return RE_HEADING.test(line) || RE_ITEM.test(line) || RE_HR.test(line) || RE_QUOTE.test(line)
    || RE_FENCE.test(line) || RE_IMAGE.test(line) || isTableStart(lines, i)
}

type ListNode = { ordered: boolean; items: { text: string; children: ListNode[] }[] }

function parseList(lines: string[], start: number, indent: number): { node: ListNode; next: number } {
  const first = lines[start].match(RE_ITEM)!
  const node: ListNode = { ordered: isOrdered(first[2]), items: [] }
  let i = start
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      // prazan red unutar liste dozvoljen samo ako lista nastavlja
      let j = i + 1
      while (j < lines.length && !lines[j].trim()) j++
      if (j < lines.length && RE_ITEM.test(lines[j]) && indentOf(lines[j]) >= indent) { i = j; continue }
      break
    }
    const m = line.match(RE_ITEM)
    const lead = indentOf(line)
    if (m && lead === indent) {
      if (isOrdered(m[2]) !== node.ordered) break
      node.items.push({ text: m[3], children: [] })
      i++
    } else if (m && lead > indent && node.items.length) {
      const sub = parseList(lines, i, lead)
      node.items[node.items.length - 1].children.push(sub.node)
      i = sub.next
    } else if (!m && lead > indent && node.items.length && !startsBlock(lines, i)) {
      node.items[node.items.length - 1].text += ' ' + line.trim()
      i++
    } else {
      break
    }
  }
  return { node, next: i }
}

function renderList(node: ListNode, key: string, depth = 0): ReactNode {
  const Tag = node.ordered ? 'ol' : 'ul'
  return (
    <Tag key={key} className={`${depth === 0 ? 'my-5' : 'mt-2'} ml-6 space-y-2 text-neutral-300 leading-relaxed ${node.ordered ? 'list-decimal' : 'list-disc'} marker:text-[#d4af37]/70`}>
      {node.items.map((it, idx) => (
        <li key={idx}>
          {renderInline(it.text, `${key}-${idx}`)}
          {it.children.map((c, ci) => renderList(c, `${key}-${idx}-${ci}`, depth + 1))}
        </li>
      ))}
    </Tag>
  )
}

export default function BlogMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let k = 0

  while (i < lines.length) {
    const line = lines[i]

    if (!line.trim()) { i++; continue }

    if (RE_FENCE.test(line)) {
      const code: string[] = []
      i++
      while (i < lines.length && !RE_FENCE.test(lines[i])) code.push(lines[i++])
      i++
      blocks.push(
        <pre key={k++} className="overflow-x-auto rounded-xl bg-[#111] border border-[#1f1f1f] text-neutral-200 text-xs leading-relaxed p-4 my-6">
          <code>{code.join('\n')}</code>
        </pre>
      )
      continue
    }

    const h = line.match(RE_HEADING)
    if (h) {
      // Naslov članka je h1 na stranici, pa se "#" i "##" prikazuju kao h2.
      const level = Math.max(2, h[1].length)
      const text = h[2].trim()
      const id = slugifyHeading(unesc(esc(text)))
      const cls = level === 2
        ? 'text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-14 mb-4 scroll-mt-28'
        : 'text-lg sm:text-xl font-bold text-white mt-10 mb-3 scroll-mt-28'
      const Tag = (`h${level}` as 'h2' | 'h3' | 'h4')
      blocks.push(<Tag key={k++} id={id || undefined} className={cls}>{renderInline(text, `h${k}`)}</Tag>)
      i++
      continue
    }

    if (RE_HR.test(line)) {
      blocks.push(<hr key={k++} className="my-10 border-[#1f1f1f]" />)
      i++
      continue
    }

    const img = line.match(RE_IMAGE)
    if (img) {
      const src = safeSrc(img[2])
      if (src) {
        blocks.push(
          <figure key={k++} className="my-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={img[1]} loading="lazy" className="w-full rounded-xl border border-[#1f1f1f]" />
            {img[1] && <figcaption className="mt-2 text-xs text-neutral-500 text-center">{img[1]}</figcaption>}
          </figure>
        )
      }
      i++
      continue
    }

    if (isTableStart(lines, i)) {
      const head = splitRow(lines[i])
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(splitRow(lines[i++]))
      blocks.push(
        <div key={k++} className="my-6 overflow-x-auto rounded-xl border border-[#1f1f1f]">
          <table className="w-full text-sm text-left text-neutral-300">
            <thead className="bg-[#111] text-white">
              <tr>{head.map((c, ci) => <th key={ci} className="px-4 py-3 font-semibold">{renderInline(c, `th${k}-${ci}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri} className="border-t border-[#1f1f1f]">
                  {r.map((c, ci) => <td key={ci} className="px-4 py-3 align-top">{renderInline(c, `td${k}-${ri}-${ci}`)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }

    if (RE_QUOTE.test(line)) {
      const q: string[] = []
      while (i < lines.length && RE_QUOTE.test(lines[i])) q.push(lines[i++].match(RE_QUOTE)![1])
      blocks.push(
        <blockquote key={k++} className="my-6 border-l-4 border-[#d4af37]/60 bg-[#111] rounded-r-xl px-5 py-3 text-neutral-300 leading-relaxed">
          {renderInline(q.join(' '), `q${k}`)}
        </blockquote>
      )
      continue
    }

    if (RE_ITEM.test(line)) {
      const { node, next } = parseList(lines, i, indentOf(line))
      blocks.push(renderList(node, `list${k++}`))
      i = next
      continue
    }

    const para: ReactNode[] = []
    let first = true
    while (i < lines.length && lines[i].trim() && (first || !startsBlock(lines, i))) {
      const raw = lines[i]
      const hardBreak = / {2,}$/.test(raw) || /\\$/.test(raw)
      const text = raw.trim().replace(/\\$/, '')
      if (!first) para.push(' ')
      para.push(...renderInline(text, `p${k}-${i}`))
      if (hardBreak && i + 1 < lines.length && lines[i + 1].trim()) para.push(<br key={`br${k}-${i}`} />)
      first = false
      i++
    }
    blocks.push(<p key={k++} className="my-5 text-neutral-300 leading-relaxed">{para}</p>)
  }

  return <>{blocks}</>
}

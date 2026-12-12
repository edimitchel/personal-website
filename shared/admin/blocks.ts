export type BlockKind = 'heading' | 'paragraph' | 'rule' | 'quote' | 'list' | 'table' | 'code' | 'html' | 'component'

export type DiffBlock = {
  id: string
  kind: BlockKind
  raw: string
  name?: string
  anchor?: string
  slot: string
  children: DiffBlock[]
}

type Piece =
  | { type: 'glue'; raw: string }
  | { type: 'block'; block: DiffBlock }

export type Gap =
  | { type: 'pair'; left: DiffBlock; right: DiffBlock }
  | { type: 'insert'; left: DiffBlock }
  | { type: 'extra'; right: DiffBlock }
  | { type: 'conflict'; left: DiffBlock; right: DiffBlock }

export type FragmentKind = 'title' | 'text' | 'item' | 'attribute' | 'code'

export type Fragment = {
  id: string
  kind: FragmentKind
  label: string
  source: string
  start: number
  end: number
}

const skipAttr = new Set(['icon', 'iconname', 'class', 'id', 'target', 'href', 'src', 'to', 'experiences', 'slug', 'color', 'variant', 'size'])

export function parseBlocks(markdown: string): DiffBlock[] {
  return blocksIn(parsePieces(markdown, { n: 0 }, ''))
}

export function joinBlocks(markdown: string): string {
  return joinPieces(parsePieces(markdown, { n: 0 }, ''))
}

export function alignDocuments(french: string, english: string): Gap[] {
  const left = parseBlocks(french)
  const right = parseBlocks(english)
  const slots: string[] = []
  for (const block of [...left, ...right]) {
    if (!slots.includes(block.slot)) {
      slots.push(block.slot)
    }
  }
  return slots.flatMap(slot => alignSlot(
    left.filter(block => block.slot === slot),
    right.filter(block => block.slot === slot),
  ))
}

export function hasStructuralGap(gaps: Gap[]): boolean {
  return gaps.some(gap => gap.type !== 'pair')
}

export function blankColumn(french: string, english: string): 'french' | 'english' | null {
  const prose = (markdown: string) => parseBlocks(markdown).some(block => block.kind !== 'heading')
  const hasFrench = prose(french)
  const hasEnglish = prose(english)
  if (hasFrench && !hasEnglish) {
    return 'english'
  }
  if (hasEnglish && !hasFrench) {
    return 'french'
  }
  return null
}

export function replaceBlock(markdown: string, id: string, raw: string): string {
  const pieces = parsePieces(markdown, { n: 0 }, '')
  const next = pieces.map((piece) => {
    if (piece.type === 'block' && piece.block.id === id) {
      return { type: 'block' as const, block: { ...piece.block, raw } }
    }
    return piece
  })
  return joinPieces(next)
}

export function insertTranslated(markdown: string, afterId: string | null, raw: string, slot: string): string {
  const source = markdown.trim() ? markdown.replace(/\s*$/, '\n') : ''
  const pieces = parsePieces(source, { n: 0 }, '')
  const block = makeBlock(raw.trimEnd().endsWith('\n') ? raw.trimEnd() : `${raw.trimEnd()}\n`, 'inserted', 'paragraph', slot)
  const addition: Piece[] = [
    { type: 'glue', raw: source.trim() ? '\n' : '' },
    { type: 'block', block },
  ]
  if (!afterId) {
    return joinPieces([...addition, ...pieces]).replace(/^\n+/, '')
  }
  const index = pieces.findIndex(piece => piece.type === 'block' && piece.block.id === afterId)
  if (index < 0) {
    return joinPieces([...pieces, ...addition])
  }
  pieces.splice(index + 1, 0, ...addition)
  return joinPieces(pieces)
}

export function fragmentsOf(raw: string): Fragment[] {
  const fragments: Fragment[] = []
  const lines = lineSpans(raw)
  let cursor = 0
  let count = 0
  const push = (kind: FragmentKind, label: string, start: number, end: number) => {
    const [from, to, source] = trimSpan(raw, start, end)
    if (!source || isSkippable(source)) {
      return
    }
    fragments.push({ id: `f${count++}`, kind, label, source, start: from, end: to })
  }

  while (cursor < lines.length) {
    const line = lines[cursor]
    const trimmed = line?.text.trim() ?? ''
    if (!trimmed || isSlot(trimmed) || isFenceClose(trimmed)) {
      cursor++
      continue
    }
    if (trimmed.startsWith('```')) {
      const open = cursor
      cursor++
      while (cursor < lines.length && !(lines[cursor]?.text.trim().startsWith('```'))) {
        cursor++
      }
      const innerStart = lines[open + 1]?.start ?? line?.end ?? raw.length
      const innerEnd = lines[cursor]?.start ?? raw.length
      push('code', 'code', innerStart, innerEnd)
      cursor = Math.min(cursor + 1, lines.length)
      continue
    }
    for (const attr of trimmed.matchAll(/(\w+)=(?:"([^"]*)"|'([^']*)')/g)) {
      const key = attr[1] ?? ''
      const value = attr[2] ?? attr[3] ?? ''
      if (skipAttr.has(key.toLowerCase()) || !line) {
        continue
      }
      const at = line.start + line.text.indexOf(value)
      if (at >= line.start) {
        push('attribute', key, at, at + value.length)
      }
    }
    if (fenceOpen(trimmed)) {
      cursor++
      continue
    }
    const heading = /^(#{1,6}\s+)(\S.*)$/.exec(line?.text ?? '')
    if (heading?.[1] && line) {
      push('title', 'title', line.start + heading[1].length, line.end)
      cursor++
      continue
    }
    const item = /^(\s*(?:[-*+]|\d+\.)\s+)/.exec(line?.text ?? '')
    if (item?.[1] && line) {
      push('item', 'item', line.start + item[1].length, line.end)
      cursor++
      continue
    }
    const quote = /^(>\s?)/.exec(line?.text ?? '')
    if (quote?.[1] && /^>\s?/.test(trimmed) && line) {
      push('text', 'text', line.start + quote[1].length, line.end)
      cursor++
      continue
    }
    const start = cursor
    cursor++
    while (cursor < lines.length && (lines[cursor]?.text.trim() ?? '') && !startsBlock(lines[cursor]?.text ?? '')) {
      cursor++
    }
    const first = lines[start]
    const last = lines[cursor - 1]
    if (first && last) {
      push('text', 'text', first.start, last.end)
    }
  }
  return fragments
}

export function defaultChoice(fragment: Fragment): 'suggest' | 'keep' | 'skip' {
  if (fragment.kind === 'code') {
    return 'skip'
  }
  if (!/\s/.test(fragment.source) && fragment.source.length < 28) {
    return 'keep'
  }
  return 'suggest'
}

export function applyFragments(raw: string, edits: { start: number; end: number; text: string }[]) {
  let next = raw
  for (const edit of [...edits].sort((left, right) => right.start - left.start)) {
    next = next.slice(0, edit.start) + edit.text + next.slice(edit.end)
  }
  return next
}

export function rewriteBlocks(
  markdown: string,
  edits: ReadonlyMap<string, { start: number, end: number, text: string }[]>,
) {
  const pieces = parsePieces(markdown, { n: 0 }, '')
  const next = pieces.map((piece) => {
    if (piece.type !== 'block') {
      return piece
    }
    const blockEdits = edits.get(piece.block.id)
    if (!blockEdits?.length) {
      return piece
    }
    return {
      type: 'block' as const,
      block: { ...piece.block, raw: applyFragments(piece.block.raw, blockEdits) },
    }
  })
  return joinPieces(next)
}

function parsePieces(markdown: string, ids: { n: number }, inherited: string): Piece[] {
  const lines = lineSpans(markdown)
  const pieces: Piece[] = []
  let slot = inherited
  let glueAt = 0
  let cursor = 0

  const flush = (until: number) => {
    if (until > glueAt) {
      pieces.push({ type: 'glue', raw: markdown.slice(glueAt, until) })
    }
    glueAt = until
  }

  while (cursor < lines.length) {
    const line = lines[cursor]
    if (!line) {
      break
    }
    const trimmed = line.text.trim()
    if (!trimmed) {
      cursor++
      continue
    }
    if (isSlot(trimmed)) {
      slot = trimmed.slice(1)
      cursor++
      continue
    }
    const opened = fenceOpen(trimmed)
    if (opened) {
      const end = componentEnd(lines, cursor)
      const closing = lines[end - 1]
      const interiorStart = line.end
      const interiorEnd = closing && isFenceClose(closing.text.trim()) ? closing.start : (closing?.end ?? markdown.length)
      const interior = markdown.slice(interiorStart, interiorEnd)
      if (shouldExplode(interior)) {
        flush(line.start)
        pieces.push({ type: 'glue', raw: markdown.slice(line.start, interiorStart) })
        pieces.push(...parsePieces(interior, ids, slot))
        pieces.push({ type: 'glue', raw: markdown.slice(interiorEnd, closing?.end ?? markdown.length) })
        glueAt = closing?.end ?? markdown.length
        cursor = end
        continue
      }
      flush(line.start)
      const raw = markdown.slice(line.start, closing?.end ?? markdown.length)
      pieces.push({ type: 'block', block: makeBlock(raw, `b${ids.n++}`, 'component', slot, opened.name, anchorOf(trimmed)) })
      glueAt = closing?.end ?? markdown.length
      cursor = end
      continue
    }

    const kind = kindAt(line.text)
    const end = consume(lines, cursor, kind)
    flush(line.start)
    const raw = markdown.slice(line.start, lines[end - 1]?.end ?? markdown.length)
    pieces.push({ type: 'block', block: makeBlock(raw, `b${ids.n++}`, kind, slot) })
    glueAt = lines[end - 1]?.end ?? markdown.length
    cursor = end
  }
  flush(markdown.length)
  return pieces
}

function shouldExplode(interior: string): boolean {
  return lineSpans(interior).some((line) => {
    const trimmed = line.text.trim()
    return isSlot(trimmed) || Boolean(fenceOpen(trimmed))
  })
}

function blocksIn(pieces: Piece[]): DiffBlock[] {
  const blocks: DiffBlock[] = []
  let slot = ''
  for (const piece of pieces) {
    if (piece.type === 'glue') {
      const found = piece.raw.split('\n').map(line => line.trim()).find(isSlot)
      if (found) {
        slot = found.slice(1)
      }
      continue
    }
    piece.block.slot = piece.block.slot || slot
    blocks.push(piece.block)
  }
  return blocks
}

function joinPieces(pieces: Piece[]): string {
  return pieces.map(piece => piece.type === 'glue' ? piece.raw : piece.block.raw).join('')
}

function alignSlot(left: DiffBlock[], right: DiffBlock[]): Gap[] {
  const pairRight = new Array<number>(left.length).fill(-1)
  const conflictAt = new Set<number>()
  const used = new Set<number>()

  left.forEach((block, index) => {
    if (!block.name || !block.anchor) {
      return
    }
    const match = right.findIndex((other, otherIndex) => !used.has(otherIndex) && other.kind === block.kind && other.name === block.name && other.anchor === block.anchor)
    if (match >= 0) {
      pairRight[index] = match
      used.add(match)
    }
  })

  for (const kind of new Set<BlockKind>([...left.map(block => block.kind), ...right.map(block => block.kind)])) {
    const leftIndexes = left.flatMap((block, index) => block.kind === kind && (pairRight[index] ?? -1) < 0 ? [index] : [])
    const rightIndexes = right.flatMap((block, index) => block.kind === kind && !used.has(index) ? [index] : [])
    for (let index = 0; index < Math.min(leftIndexes.length, rightIndexes.length); index++) {
      const leftIndex = leftIndexes[index] ?? -1
      const rightIndex = rightIndexes[index] ?? -1
      if (leftIndex >= 0 && rightIndex >= 0) {
        pairRight[leftIndex] = rightIndex
        used.add(rightIndex)
      }
    }
  }

  const leftOver = left.flatMap((_, index) => (pairRight[index] ?? -1) < 0 ? [index] : [])
  const rightOver = right.flatMap((_, index) => used.has(index) ? [] : [index])
  for (let index = 0; index < Math.min(leftOver.length, rightOver.length); index++) {
    const leftIndex = leftOver[index] ?? -1
    const rightIndex = rightOver[index] ?? -1
    if (leftIndex >= 0 && rightIndex >= 0) {
      pairRight[leftIndex] = rightIndex
      used.add(rightIndex)
      conflictAt.add(leftIndex)
    }
  }

  const gaps: Gap[] = []
  const emitted = new Set<number>()
  const paired = new Set(pairRight.filter(index => index >= 0))
  const emitExtras = (limit: number) => {
    for (let index = 0; index < limit; index++) {
      if (emitted.has(index) || paired.has(index)) {
        continue
      }
      const block = right[index]
      if (block) {
        gaps.push({ type: 'extra', right: block })
      }
      emitted.add(index)
    }
  }

  left.forEach((block, index) => {
    const rightIndex = pairRight[index] ?? -1
    if (rightIndex < 0) {
      gaps.push({ type: 'insert', left: block })
      return
    }
    emitExtras(rightIndex)
    const other = right[rightIndex]
    if (!other) {
      gaps.push({ type: 'insert', left: block })
      return
    }
    gaps.push(conflictAt.has(index) ? { type: 'conflict', left: block, right: other } : { type: 'pair', left: block, right: other })
    emitted.add(rightIndex)
  })
  emitExtras(right.length)
  return gaps
}

function flattenPairs(gaps: Gap[]): Gap[] {
  return gaps.flatMap((gap) => {
    if (gap.type === 'pair' && gap.left.children.length && gap.right.children.length && gap.left.name && gap.left.name === gap.right.name) {
      return flattenPairs(alignSlot(gap.left.children, gap.right.children))
    }
    return [gap]
  })
}

function makeBlock(raw: string, id: string, kind: BlockKind, slot: string, name?: string, anchor?: string): DiffBlock {
  return { id, kind, raw, slot, name, anchor, children: [] }
}

function kindAt(line: string): BlockKind {
  const trimmed = line.trim()
  if (trimmed.startsWith('```')) return 'code'
  if (/^#{1,6}\s+\S/.test(trimmed)) return 'heading'
  if (/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(trimmed)) return 'rule'
  if (/^>\s?/.test(trimmed)) return 'quote'
  if (/^(?:[-*+]|\d+\.)\s+/.test(trimmed)) return 'list'
  if (trimmed.startsWith('|')) return 'table'
  if (trimmed.startsWith('<')) return 'html'
  return 'paragraph'
}

function consume(lines: LineSpan[], start: number, kind: BlockKind): number {
  let cursor = start + 1
  if (kind === 'code') {
    while (cursor < lines.length && !(lines[cursor]?.text.trim().startsWith('```'))) cursor++
    return cursor < lines.length ? cursor + 1 : cursor
  }
  if (kind === 'heading' || kind === 'rule') return start + 1
  if (kind === 'list') {
    while (cursor < lines.length && (/^(?:[-*+]|\d+\.)\s+/.test(lines[cursor]?.text.trim() ?? '') || /^\s+\S/.test(lines[cursor]?.text ?? ''))) cursor++
    return cursor
  }
  if (kind === 'quote') {
    while (cursor < lines.length && /^>\s?/.test(lines[cursor]?.text.trim() ?? '')) cursor++
    return cursor
  }
  if (kind === 'table') {
    while (cursor < lines.length && (lines[cursor]?.text.trim().startsWith('|') ?? false)) cursor++
    return cursor
  }
  while (cursor < lines.length && (lines[cursor]?.text.trim() ?? '') && !startsBlock(lines[cursor]?.text ?? '')) cursor++
  return cursor
}

function startsBlock(line: string): boolean {
  const trimmed = line.trim()
  return Boolean(fenceOpen(trimmed)) || isSlot(trimmed) || kindAt(line) !== 'paragraph'
}

function componentEnd(lines: LineSpan[], start: number): number {
  const opened = fenceOpen(lines[start]?.text.trim() ?? '')
  if (!opened) return start + 1
  const stack = [opened.colons.length]
  let cursor = start + 1
  while (cursor < lines.length && stack.length) {
    const trimmed = lines[cursor]?.text.trim() ?? ''
    const inner = fenceOpen(trimmed)
    const close = isFenceClose(trimmed) ? (trimmed.match(/^:+/)?.[0].length ?? 0) : 0
    if (inner) stack.push(inner.colons.length)
    else if (close) {
      if (stack.at(-1) === close) stack.pop()
      else {
        const at = stack.lastIndexOf(close)
        if (at >= 0) stack.length = at
      }
    }
    cursor++
  }
  return cursor
}

function fenceOpen(line: string): { colons: string; name: string } | null {
  const match = /^(:+)([A-Za-z][\w-]*)/.exec(line.trim())
  if (!match?.[1] || !match[2]) return null
  return { colons: match[1], name: match[2] }
}

function isFenceClose(line: string): boolean {
  return /^:+\s*$/.test(line.trim())
}

function isSlot(line: string): boolean {
  return /^#[A-Za-z][\w-]*$/.test(line.trim())
}

function anchorOf(line: string): string | undefined {
  return /(?:icon|iconName)="([^"]+)"/.exec(line)?.[1]
    ?? /(?:icon|iconName)='([^']+)'/.exec(line)?.[1]
    ?? /(?:href|src|url)="([^"]+)"/.exec(line)?.[1]
}

function isSkippable(source: string): boolean {
  const value = source.trim()
  if (!value || /\{\{\s*\$doc\./.test(value)) return true
  if (/^https?:\/\//.test(value) || /^i-[a-z0-9-]+$/.test(value)) return true
  return /^[\p{Extended_Pictographic}\s]+$/u.test(value)
}

function trimSpan(raw: string, start: number, end: number): [number, number, string] {
  let from = start
  let to = Math.min(end, raw.length)
  while (from < to && /\s/.test(raw[from] ?? '')) from++
  while (to > from && /\s/.test(raw[to - 1] ?? '')) to--
  return [from, to, raw.slice(from, to)]
}

type LineSpan = { text: string; start: number; end: number }

function lineSpans(source: string): LineSpan[] {
  const lines: LineSpan[] = []
  let cursor = 0
  while (cursor < source.length) {
    const breakAt = source.indexOf('\n', cursor)
    if (breakAt === -1) {
      lines.push({ text: source.slice(cursor), start: cursor, end: source.length })
      break
    }
    lines.push({ text: source.slice(cursor, breakAt), start: cursor, end: breakAt + 1 })
    cursor = breakAt + 1
  }
  return lines
}

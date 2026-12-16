import type { ContentField } from './collections'
import { alignDocuments, fragmentsOf, parseBlocks, rewriteBlocks, type BlockKind, type FragmentKind } from './blocks'

export const translatedListKeys = ['categories', 'tags', 'technologies'] as const

export type TranslationDocument = {
  title: string
  body: string
  form: Record<string, unknown>
  extras: string
}

export type ManualField = {
  id: string
  blockId: string
  kind: FragmentKind
  label: string
  source: string
  value: string
  editable: boolean
  start: number
  end: number
}

export type ManualGroup = {
  id: string
  kind: BlockKind
  name?: string
  rows: ManualField[]
}

const keptHidden = new Set<string>(['title', 'description', 'name', 'lang', ...translatedListKeys])

export function listValues(value: unknown) {
  if (!Array.isArray(value)) {
    return []
  }
  return value.map(item => String(item).trim()).filter(Boolean)
}

export function keptEntries(fields: ContentField[], form: Record<string, unknown>) {
  const entries: { key: string, labelKey: string, value: string }[] = []
  for (const field of fields) {
    if (keptHidden.has(field.key)) {
      continue
    }
    const value = form[field.key]
    if (value === true) {
      entries.push({ key: field.key, labelKey: field.labelKey, value: 'true' })
      continue
    }
    if (Array.isArray(value)) {
      const list = listValues(value)
      if (!list.length) {
        continue
      }
      entries.push({ key: field.key, labelKey: field.labelKey, value: list.join(', ') })
      continue
    }
    if (value === false || value == null) {
      continue
    }
    let text = String(value).trim()
    if (!text) {
      continue
    }
    if (/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(text)) {
      text = text.slice(0, 10)
    }
    entries.push({ key: field.key, labelKey: field.labelKey, value: text })
  }
  return entries
}

export function targetExtras(raw: string) {
  try {
    const parsed = JSON.parse(raw || '{}') as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return '{}'
    }
    const copy = { ...(parsed as Record<string, unknown>) }
    delete copy._i18nSourceHash
    return JSON.stringify(copy, null, 2)
  }
  catch {
    return '{}'
  }
}

export function manualGroups(body: string): ManualGroup[] {
  return parseBlocks(body).flatMap((block) => {
    const rows = fragmentsOf(block.raw).map(fragment => ({
      id: `${block.id}:${fragment.id}`,
      blockId: block.id,
      kind: fragment.kind,
      label: fragment.label,
      source: fragment.source,
      value: '',
      editable: fragment.kind !== 'code',
      start: fragment.start,
      end: fragment.end,
    }))
    if (!rows.length) {
      return []
    }
    return [{ id: block.id, kind: block.kind, name: block.name, rows }]
  })
}

export function prefillGroups(sourceBody: string, targetBody: string, groups: ManualGroup[]) {
  const next = groups.map(group => ({
    ...group,
    rows: group.rows.map(row => ({ ...row })),
  }))
  if (!targetBody.trim()) {
    return next
  }
  const translated = new Map<string, string[]>()
  for (const gap of alignDocuments(sourceBody, targetBody)) {
    if (gap.type === 'insert' || gap.type === 'extra') {
      continue
    }
    translated.set(gap.left.id, fragmentsOf(gap.right.raw)
      .filter(fragment => fragment.kind !== 'code')
      .map(fragment => fragment.source))
  }
  for (const group of next) {
    const values = translated.get(group.id) ?? []
    let index = 0
    for (const row of group.rows) {
      if (!row.editable) {
        continue
      }
      const value = (values[index] ?? '').trim()
      index += 1
      if (value && value !== row.source.trim()) {
        row.value = value
      }
    }
  }
  return next
}

function fieldText(row: ManualField) {
  const value = row.value.trim()
  if (!value) {
    return ''
  }
  if (row.kind === 'text') {
    return value
  }
  return value.replace(/\s+/g, ' ')
}

export function applyManualGroups(body: string, groups: ManualGroup[]) {
  const edits = new Map<string, { start: number, end: number, text: string }[]>()
  for (const group of groups) {
    for (const row of group.rows) {
      if (!row.editable) {
        continue
      }
      const text = fieldText(row)
      if (!text || text === row.source) {
        continue
      }
      const list = edits.get(row.blockId) ?? []
      list.push({ start: row.start, end: row.end, text })
      edits.set(row.blockId, list)
    }
  }
  if (!edits.size) {
    return body
  }
  return rewriteBlocks(body, edits)
}

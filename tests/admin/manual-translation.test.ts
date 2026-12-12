import { describe, expect, it } from 'vitest'
import type { ContentField } from '../../shared/admin/collections'
import {
  applyManualGroups,
  keptEntries,
  listValues,
  manualGroups,
  prefillGroups,
  targetExtras,
} from '../../shared/admin/manual-translation'

const source = [
  '## Bonjour',
  '',
  'Un paragraphe.',
  '',
  '```js',
  'const a = 1',
  '```',
  '',
  '- un',
  '- deux',
  '',
].join('\n')

function fill(body: string, values: Record<string, string>) {
  const groups = manualGroups(body)
  for (const group of groups) {
    for (const row of group.rows) {
      if (values[row.source]) {
        row.value = values[row.source]
      }
    }
  }
  return { groups, text: applyManualGroups(body, groups) }
}

describe('manual translation', () => {
  it('keeps structure and replaces only the filled passages', () => {
    const { groups, text } = fill(source, {
      'Bonjour': 'Hello',
      'Un paragraphe.': 'A paragraph.',
      'un': 'one',
    })
    const code = groups.flatMap(group => group.rows).find(row => row.kind === 'code')
    expect(code?.editable).toBe(false)
    expect(text).toBe([
      '## Hello',
      '',
      'A paragraph.',
      '',
      '```js',
      'const a = 1',
      '```',
      '',
      '- one',
      '- deux',
      '',
    ].join('\n'))
  })

  it('leaves the source untouched when every field stays empty', () => {
    expect(applyManualGroups(source, manualGroups(source))).toBe(source)
  })

  it('prefills a translation that already differs, and skips an identical copy', () => {
    const translated = [
      '## Hello',
      '',
      'A paragraph.',
      '',
      '```js',
      'const a = 1',
      '```',
      '',
      '- one',
      '- two',
      '',
    ].join('\n')
    const filled = prefillGroups(source, translated, manualGroups(source))
    const values = filled.flatMap(group => group.rows).filter(row => row.editable).map(row => row.value)
    expect(values).toEqual(['Hello', 'A paragraph.', 'one', 'two'])
    const same = prefillGroups(source, source, manualGroups(source))
    expect(same.flatMap(group => group.rows).every(row => row.value === '')).toBe(true)
  })

  it('rewrites a component attribute without touching the fence', () => {
    const block = ':::skill-group{category="Front"}\n:::\n'
    const { text } = fill(block, { Front: 'Front-end' })
    expect(text).toContain('category="Front-end"')
    expect(text.startsWith(':::skill-group{')).toBe(true)
  })

  it('drops the source hash and lists what the form will copy', () => {
    expect(targetExtras('{"_i18nSourceHash":"abc","note":"keep"}')).toBe('{\n  "note": "keep"\n}')
    expect(targetExtras('not-json')).toBe('{}')
    expect(listValues([' Vue ', '', 12])).toEqual(['Vue', '12'])
    const fields = [
      { key: 'slug', labelKey: 'admin.fields.slug', kind: 'string' },
      { key: 'title', labelKey: 'admin.fields.title', kind: 'string' },
      { key: 'draft', labelKey: 'admin.fields.draft', kind: 'boolean' },
      { key: 'categories', labelKey: 'admin.fields.categories', kind: 'list' },
      { key: 'created', labelKey: 'admin.fields.created', kind: 'date' },
    ] as ContentField[]
    expect(keptEntries(fields, {
      slug: 'hello',
      title: 'Hello',
      draft: false,
      categories: ['Vue'],
      created: '2024-01-02T00:00:00.000Z',
    })).toEqual([
      { key: 'slug', labelKey: 'admin.fields.slug', value: 'hello' },
      { key: 'created', labelKey: 'admin.fields.created', value: '2024-01-02' },
    ])
  })
})

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { alignDocuments, blankColumn, defaultChoice, fragmentsOf, hasStructuralGap, joinBlocks, parseBlocks } from '../../shared/admin/blocks'

function read(path: string) {
  return readFileSync(resolve(process.cwd(), path), 'utf8').replace(/^---[\s\S]*?---\n/, '')
}

describe('block diff', () => {
  it('recombines about, an article, and a project without changing them', () => {
    for (const path of [
      'content/pages/fr/about.md',
      'content/articles/fr/les-outils-gratuits-que-jutilise.md',
      'content/projects/fr/colibri.md',
    ]) {
      const body = read(path)
      expect(joinBlocks(body)).toBe(body)
    }
  })

  it('lists each skill group instead of the whole about page', () => {
    const blocks = parseBlocks(read('content/pages/fr/about.md'))
    const skills = blocks.filter(block => block.name === 'skill-group')
    expect(skills.length).toBeGreaterThan(1)
    expect(skills.every(block => block.slot === 'skills')).toBe(true)
    const icons = skills.flatMap(block => fragmentsOf(block.raw).map(fragment => fragment.source))
    expect(icons.some(source => source.startsWith('i-'))).toBe(false)
  })

  it('treats a french-only article as insertions', () => {
    const gaps = alignDocuments(read('content/articles/fr/les-outils-gratuits-que-jutilise.md'), '')
    expect(gaps.length).toBeGreaterThan(0)
    expect(gaps.every(gap => gap.type === 'insert')).toBe(true)
    expect(hasStructuralGap(gaps)).toBe(true)
    const article = read('content/articles/fr/les-outils-gratuits-que-jutilise.md')
    expect(blankColumn(article, '')).toBe('english')
    expect(blankColumn(article, '# Title\n')).toBe('english')
    expect(blankColumn('', article)).toBe('french')
  })

  it('leaves a document token out of the translatable fragments', () => {
    const blocks = parseBlocks(read('content/projects/fr/colibri.md'))
    const token = blocks.find(block => block.raw.includes('$doc.description'))
    expect(token).toBeTruthy()
    expect(fragmentsOf(token?.raw ?? '').some(fragment => fragment.source.includes('$doc'))).toBe(false)
  })

  it('pairs paragraphs of the same rank and conflicts a paragraph with a list', () => {
    const paired = alignDocuments('# Titre\n\nUn.\n\nDeux.\n', '# Title\n\nOne.\n\nTwo.\n')
    expect(paired.map(gap => gap.type)).toEqual(['pair', 'pair', 'pair'])
    expect(hasStructuralGap(paired)).toBe(false)
    expect(blankColumn('# Titre\n\nUn.\n\nDeux.\n', '# Title\n\nOne.\n\nTwo.\n')).toBe(null)

    const conflict = alignDocuments('Un paragraphe.\n', '- une\n- liste\n')
    expect(conflict.map(gap => gap.type)).toEqual(['conflict'])
  })

  it('keeps short names and skips code by default', () => {
    const [name] = fragmentsOf(':::skill-group{category="Vue.js"}\n:::\n')
    const [code] = fragmentsOf('```\nconst a = 1\n```\n')
    expect(name && defaultChoice(name)).toBe('keep')
    expect(code && defaultChoice(code)).toBe('skip')
  })
})

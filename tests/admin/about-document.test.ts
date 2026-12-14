import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { alignDocuments, hasStructuralGap, joinBlocks } from '../../shared/admin/blocks'
import { readAbout, sliceAboutBlock, writeAboutBlock } from '../../shared/admin/about-document'

function body(path: string) {
  return readFileSync(resolve(process.cwd(), path), 'utf8').replace(/^---[\s\S]*?---\n/, '')
}

describe('about document', () => {
  it('keeps each locale title in the about block', async () => {
    const french = body('content/pages/fr/about.md').replace(/^\n+/, '')
    const english = body('content/pages/about.md').replace(/^\n+/, '')
    const fr = await readAbout(french, {})
    const en = await readAbout(english, {})

    expect(fr.skillsTitle).toBe('Compétences & expertises')
    expect(fr.stackTitle).toBe('Stack technologique')
    expect(fr.passionsTitle).toBe('Passions & intérêts')
    expect(fr.enterpriseTitle).toBe('L\'identité de l\'entreprise')
    expect(fr.experiencesTitle).toBe('Expériences')
    expect(fr.missionTitle).toBe('Mission')
    expect(fr.servicesTitle).toBe('Services')
    expect(fr.skills[0]?.category).toBe('Développement Frontend')
    expect(fr.stack[1]?.technologies[3]?.level).toBe('Intermédiaire')

    expect(en.skillsTitle).toBe('Skills & Expertise')
    expect(en.stackTitle).toBe('Technology Stack')
    expect(en.enterpriseTitle).toBe('Enterprise identity')
    expect(en.experiencesTitle).toBe('Experiences')
    expect(en.skills[0]?.category).toBe('Frontend Development')
    expect(en.stack[1]?.technologies[3]?.level).toBe('Intermediate')
    expect(en.services.map(service => service.name)).toEqual(['Web Development', 'Consulting', 'Optimization'])

    expect(writeAboutBlock(fr)).toBe(sliceAboutBlock(french))
    expect(writeAboutBlock(en)).toBe(sliceAboutBlock(english))
    expect(joinBlocks(body('content/pages/fr/about.md'))).toBe(body('content/pages/fr/about.md'))
    expect(hasStructuralGap(alignDocuments(french, english))).toBe(false)
  })
})

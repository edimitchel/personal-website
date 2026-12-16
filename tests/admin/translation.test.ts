import { describe, expect, it } from 'vitest'
import { hashMarkdown } from '../../shared/admin/locales'
import { draftFromTranslation, resolveTranslationSetup, unwrapTranslation, withMistralFallback } from '../../server/utils/translation'

describe('translation helpers', () => {
  it('falls back to xai when the provider is unknown', () => {
    expect(resolveTranslationSetup({ provider: 'nope', apiKey: 'key' })).toMatchObject({
      id: 'xai',
      baseURL: 'https://api.x.ai/v1',
      model: 'grok-4',
      apiKey: 'key',
    })
  })

  it('uses a local Mistral key when the Nuxt translation key is empty', () => {
    const fallback = withMistralFallback(resolveTranslationSetup({ apiKey: '' }), 'local-key')
    expect(fallback).toMatchObject({
      id: 'mistral',
      baseURL: 'https://api.mistral.ai/v1',
      model: 'mistral-small-latest',
      apiKey: 'local-key',
    })
    expect(withMistralFallback(resolveTranslationSetup({ apiKey: 'nuxt-key' }), 'local-key').apiKey).toBe('nuxt-key')
    expect(withMistralFallback(resolveTranslationSetup({ apiKey: '' }), 'your_mistral_api_key_here').apiKey).toBe('')
  })

  it('treats an empty key, url, or model as not ready', () => {
    expect(resolveTranslationSetup({ apiKey: '', baseURL: 'https://example.test', model: 'm' }).apiKey).toBe('')
    expect(resolveTranslationSetup({ provider: 'local' }).baseURL).toBe('')
    expect(resolveTranslationSetup({ provider: 'local', baseURL: 'http://localhost', model: '' }).model).toBe('')
  })

  it('strips a wrapping markdown fence', () => {
    expect(unwrapTranslation('```markdown\n# Bonjour\n```')).toBe('# Bonjour')
    expect(unwrapTranslation('# Déjà propre')).toBe('# Déjà propre')
  })

  it('keeps source frontmatter and drops the source hash', () => {
    const source = '---\ntitle: Hello\nslug: hello\n_i18nSourceHash: abc\n---\nHello\n'
    const translated = '---\ntitle: Bonjour\n_i18nSourceHash: from-model\n---\nBonjour\n'
    const draft = draftFromTranslation(source, translated)
    expect(draft.frontmatter.title).toBe('Bonjour')
    expect(draft.frontmatter.slug).toBe('hello')
    expect(draft.frontmatter._i18nSourceHash).toBeUndefined()
    expect(draft.body).toBe('Bonjour\n')
  })

  it('hashes the same markdown the same way', async () => {
    const first = await hashMarkdown('# Same\n')
    const second = await hashMarkdown('# Same\n')
    const other = await hashMarkdown('# Other\n')
    expect(first).toBe(second)
    expect(first).not.toBe(other)
  })
})

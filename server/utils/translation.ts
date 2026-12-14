import { $fetch } from 'ofetch'
import { readContentMarkdown, writeContentMarkdown } from './content-source'

const providers = {
  xai: {
    baseURL: 'https://api.x.ai/v1',
    model: 'grok-4',
  },
  mistral: {
    baseURL: 'https://api.mistral.ai/v1',
    model: 'mistral-small-latest',
  },
  local: {
    baseURL: '',
    model: '',
  },
} as const

export type TranslationProviderId = keyof typeof providers

const instructions = `You translate a Markdown document.
Return only the translated Markdown, with no commentary and no code fence around the whole document.
Keep YAML keys, slugs, dates, URLs, component names, slot names (#identity, #skills, #stack, #passions, #enterprise), icon values, product names, and fenced code unchanged.
Translate human-readable prose, including the values of category, title, level, skills-title, stack-title, passions-title, enterprise-title, and experiences-title.
Translate a name attribute when it is a phrase, and leave product or library names unchanged.
Do not translate attribute names or bindings such as :experiences.
Do not add or keep a _i18nSourceHash field.`

export function resolveTranslationSetup(config: {
  provider?: string
  baseURL?: string
  model?: string
  apiKey?: string
}) {
  const id = String(config.provider || 'xai') as TranslationProviderId
  const known = providers[id] ? id : 'xai'
  const preset = providers[known]
  return {
    id: known,
    baseURL: String(config.baseURL || preset.baseURL),
    model: String(config.model || preset.model),
    apiKey: String(config.apiKey || ''),
  }
}

export function withMistralFallback(setup: ReturnType<typeof resolveTranslationSetup>, mistralApiKey?: string) {
  if (setup.apiKey) {
    return setup
  }
  const key = String(mistralApiKey || '').trim()
  if (!key || key === 'your_mistral_api_key_here') {
    return setup
  }
  return resolveTranslationSetup({
    provider: 'mistral',
    apiKey: key,
  })
}

export function translationSetup() {
  const config = useRuntimeConfig()
  return withMistralFallback(
    resolveTranslationSetup(config.translation),
    process.env.MISTRAL_API_KEY,
  )
}

export function unwrapTranslation(text: string) {
  return text.trim().replace(/^```(?:markdown|md)?\n/, '').replace(/\n```$/, '')
}

export async function translateMarkdown(input: {
  sourceLocale: 'fr' | 'en'
  targetLocale: 'fr' | 'en'
  markdown: string
}) {
  const setup = translationSetup()
  if (!setup.apiKey || !setup.baseURL || !setup.model) {
    throw createError({ statusCode: 409, statusMessage: 'missing-token' })
  }

  let result: { choices?: { message?: { content?: string } }[] }
  try {
    result = await $fetch<{ choices?: { message?: { content?: string } }[] }>(`${setup.baseURL}/chat/completions`, {
      timeout: 60_000,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${setup.apiKey}`,
      },
      body: {
        model: setup.model,
        temperature: 0,
        messages: [
          { role: 'system', content: instructions },
          {
            role: 'user',
            content: `Translate from ${input.sourceLocale} to ${input.targetLocale}.\n\n${input.markdown}`,
          },
        ],
      },
    })
  }
  catch (error) {
    const name = error instanceof Error ? error.name : ''
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw createError({ statusCode: 504, statusMessage: 'translation-timeout' })
    }
    throw error
  }

  const text = result.choices?.[0]?.message?.content?.trim() ?? ''
  if (!text) {
    throw createError({ statusCode: 502, statusMessage: 'translation-empty' })
  }
  return unwrapTranslation(text)
}

export function draftFromTranslation(sourceMarkdown: string, translated: string) {
  const source = readContentMarkdown(sourceMarkdown)
  const proposal = translated.startsWith('---')
    ? readContentMarkdown(translated)
    : { frontmatter: source.frontmatter, body: translated }
  const frontmatter = { ...source.frontmatter, ...proposal.frontmatter }
  delete frontmatter._i18nSourceHash
  return {
    frontmatter,
    body: proposal.body,
    markdown: writeContentMarkdown(frontmatter, proposal.body),
  }
}

import type { ContentCollection } from './collections'

export const contentLocales = ['fr', 'en'] as const

export type ContentLocale = typeof contentLocales[number]

export type LocaleState = 'source' | 'current' | 'missing' | 'outdated' | 'unstamped'

export type LocaleEntry = {
  locale: ContentLocale
  path: string
  exists: boolean
  hasDraft: boolean
  hash: string | null
  state: LocaleState
}

export function fileStemFromPath(collection: ContentCollection, path: string) {
  const relative = path.slice(collection.length + 1).replace(/\.md$/, '')
  return relative.replace(/^fr\//, '')
}

export function pathForLocale(collection: ContentCollection, fileStem: string, locale: ContentLocale) {
  return locale === 'fr'
    ? `${collection}/fr/${fileStem}.md`
    : `${collection}/${fileStem}.md`
}

export function isFileStem(value: string) {
  return /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value)
}

export function localeState(input: {
  locale: ContentLocale
  sourceLocale: ContentLocale
  exists: boolean
  storedHash?: string | null
  sourceHash: string
}): LocaleState {
  if (input.locale === input.sourceLocale) {
    return 'source'
  }
  if (!input.exists) {
    return 'missing'
  }
  if (!input.storedHash) {
    return 'unstamped'
  }
  if (input.storedHash === input.sourceHash) {
    return 'current'
  }
  return 'outdated'
}

export type LocaleVersion = {
  path: string
  title: string
  description: string
  image: string
  slug: string
  hasDraft: boolean
  hasPublished: boolean
}

export type ListedLocale = {
  locale: ContentLocale
  path: string
  exists: boolean
  title: string
  description: string
  slug: string
}

export type ListedDocument = {
  stem: string
  path: string
  title: string
  description: string
  image: string
  hasDraft: boolean
  hasPublished: boolean
  locales: ListedLocale[]
}

export function groupByLocale(collection: ContentCollection, versions: LocaleVersion[]): ListedDocument[] {
  const groups = new Map<string, LocaleVersion[]>()
  for (const version of versions) {
    const stem = fileStemFromPath(collection, version.path)
    if (!isFileStem(stem)) {
      continue
    }
    const list = groups.get(stem) ?? []
    list.push(version)
    groups.set(stem, list)
  }

  return [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([stem, list]) => {
      const locales = contentLocales.map((locale) => {
        const path = pathForLocale(collection, stem, locale)
        const version = list.find(item => item.path === path)
        return {
          locale,
          path,
          exists: Boolean(version),
          title: version?.title ?? '',
          description: version?.description ?? '',
          slug: version?.slug ?? '',
        }
      })
      const preferred = locales.find(item => item.locale === 'fr' && item.exists) ?? locales.find(item => item.exists)
      return {
        stem,
        path: preferred?.path ?? pathForLocale(collection, stem, 'fr'),
        title: preferred?.title || stem,
        description: preferred?.description ?? '',
        image: list.find(item => item.image)?.image ?? '',
        hasDraft: list.some(item => item.hasDraft),
        hasPublished: list.some(item => item.hasPublished),
        locales,
      }
    })
}

export async function hashMarkdown(markdown: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(markdown))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

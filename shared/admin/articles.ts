import type { ContentLocale, ListedDocument } from './locales'

export type ArticleChoice = {
  label: string
  value: string
  description: string
}

export function localeFromContentPath(path: string): ContentLocale {
  return path.split('/').includes('fr') ? 'fr' : 'en'
}

export function articleChoices(documents: ListedDocument[], locale: ContentLocale, current = ''): ArticleChoice[] {
  const choices = documents.flatMap((document) => {
    const version = document.locales.find(item => item.locale === locale && item.exists)
      ?? document.locales.find(item => item.exists)
    if (!version) {
      return []
    }
    const value = version.slug.trim() || document.stem
    const label = version.title.trim() || document.stem
    return [{ label, value, description: value }]
  })

  const selected = current.trim()
  if (selected && !choices.some(choice => choice.value === selected)) {
    choices.push({ label: selected, value: selected, description: selected })
  }

  return choices.sort((left, right) => left.label.localeCompare(right.label, 'fr'))
}

import type { InjectionKey, Ref } from 'vue'

export type ContentLocale = 'fr' | 'en'

export const contentLocaleKey: InjectionKey<Ref<ContentLocale | undefined>> = Symbol('contentLocale')

export function provideContentLocale(locale: Ref<ContentLocale | undefined>) {
  provide(contentLocaleKey, locale)
}

export function useContentText() {
  const injected = inject(contentLocaleKey, undefined)
  const { t, locale } = useI18n()
  const active = computed<ContentLocale>(() => {
    const value = injected?.value
    if (value === 'fr' || value === 'en') {
      return value
    }
    return locale.value === 'en' ? 'en' : 'fr'
  })

  function text(key: string) {
    return t(key, {}, { locale: active.value })
  }

  return { text, locale: active }
}

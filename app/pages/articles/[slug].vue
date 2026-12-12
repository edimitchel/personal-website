<template>
  <article>
    <main class="prose text-ink">
      <template v-if="shown">
        <span
          v-if="shown.created"
          class="block text-center text-sm"
        >{{ formatDate(String(shown.created)) }}</span>
        <h1 class="mt-0 text-center text-balance">
          {{ shown.title }}
        </h1>
        <img
          v-if="shown.thumbnail"
          :src="String(shown.thumbnail)"
          :alt="String(shown.title ?? '')"
          class="my-2 w-full max-h-40 md:max-h-50 object-cover"
          loading="lazy"
        >
        <SiteDraftBody :value="content" />

        <SiblingNavigation
          v-if="siblings"
          :siblings="siblings"
          collection="articles"
        />
      </template>
      <div v-else>
        <h1>{{ $t('article.notFound') }}</h1>
        <p>{{ $t('article.notFoundDescription') }}</p>
        <SwitchLocalePathLink
          v-if="isTranslated"
          :locale="locale === 'fr' ? 'en' : 'fr'"
        >
          {{ $t('article.switchLanguageForContent') }}
        </SwitchLocalePathLink>

        <NuxtLinkLocale
          v-else
          to="/articles"
        >
          {{ $t('article.goToArticles') }}
        </NuxtLinkLocale>
      </div>
    </main>
  </article>
</template>

<script setup lang="ts">
const route = useRoute()
const { locale } = useI18n()
const nuxtApp = useNuxtApp()

const { content, isTranslated } = await useTranslatedContent(
  `article-${route.params.slug}`,
  queryCollection('articles').where('slug', '=', route.params.slug),
)
const { active, frontmatter } = await useSitePreview()
const shown = computed(() => {
  if (active.value && frontmatter.value) {
    return { ...(content ?? {}), ...frontmatter.value } as NonNullable<typeof content>
  }
  return content
})

if (content?.stem) {
  await nuxtApp.runWithContext(() => useContentHreflang('articles', content.stem))
}

const { data: siblings } = content
  ? await useAsyncData(
      `siblings-articles-${route.params.slug}`,
      () => queryCollectionItemSurroundings('articles', content.path, {
        fields: ['slug', 'title'],
      }).order('created', 'DESC'),
      { default: () => null },
    )
  : { data: null }

const store = layoutStore()
if (content) {
  store.title = content.title
  useHead({
    title: 'Michel Edighoffer / ' + content.title,
  })
}
watch(shown, (value) => {
  if (!active.value || !value?.title) {
    return
  }
  store.title = value.title
  useHead({
    title: 'Michel Edighoffer / ' + value.title,
  })
})

defineOgImage('Page', {
  headline: 'Article',
  title: (content?.title ?? '').replace('Michel Edighoffer / ', ''),
  description: content?.description ?? '',
  ...(content?.thumbnail ? { image: content.thumbnail } : {}),
})

store.notTranslated = !isTranslated

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString(locale.value, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

defineContentOgImageFrom(content)
</script>

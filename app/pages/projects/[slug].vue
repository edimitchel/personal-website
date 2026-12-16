<template>
  <article>
    <main>
      <template v-if="shown">
        <ProjectHeader :project="shown" />
        <SiteDraftBody :value="content" />
        <SiblingNavigation
          v-if="siblings"
          :siblings="siblings"
          collection="projects"
        />
      </template>
      <div
        v-else
        class="prose text-ink"
      >
        <h1>{{ $t('project.notFound') }}</h1>
        <p>{{ $t('project.notFoundDescription') }}</p>

        <SwitchLocalePathLink
          v-if="isTranslated"
          :locale="locale === 'fr' ? 'en' : 'fr'"
        >
          {{ $t('article.switchLanguageForContent') }}
        </SwitchLocalePathLink>

        <NuxtLinkLocale
          v-else
          to="/projects"
        >
          {{ $t('project.goToProjects') }}
        </NuxtLinkLocale>
      </div>
    </main>
  </article>
</template>

<script setup lang="ts">
import { transformProject } from '~/utils/transformProject'

const { t } = useI18n()
const route = useRoute()
const { locale } = useI18n()
const nuxtApp = useNuxtApp()

const { content, isTranslated } = await useTranslatedContent(
  `project-${route.params.slug}`,
  queryCollection('projects').where('stem', 'LIKE', '%/' + route.params.slug + '%'),
)
const { active, frontmatter } = await useSitePreview()
const shown = computed(() => {
  if (active.value && frontmatter.value) {
    return { ...(content ?? {}), ...frontmatter.value } as NonNullable<typeof content>
  }
  return content
})

if (content?.stem) {
  await nuxtApp.runWithContext(() => useContentHreflang('projects', content.stem))
}

const { data: siblings } = content
  ? await useAsyncData(
      `project-siblings-${route.params.slug}`,
      () =>
        queryCollectionItemSurroundings('projects', content.path, {
          fields: ['slug', 'title', 'stem'],
        })
          .order('completedAt', 'DESC'),
      {
        transform: siblings => siblings.map(sibling => sibling ? transformProject(sibling) : null),
        default: () => null,
      },
    )
  : { data: null }

const store = layoutStore()
if (content) {
  store.title = content.title

  if (content.image) {
    store.headerImage = { src: content.image, title: content.title }
  }
}
watch(shown, (value) => {
  if (!active.value || !value?.title) {
    return
  }
  store.title = value.title
  if (value.image) {
    store.headerImage = { src: value.image, title: value.title }
  }
})
useHead({
  title: 'Michel Edighoffer / ' + content?.title,
  meta: [
    {
      name: 'description',
      content: t('project.description', { organization: content?.organization, description: content?.description }),
    },
    {
      property: 'og:title',
      content: `${content?.title}`,
    },
    {
      property: 'og:description',
      content: t('project.description', { organization: content?.organization, description: content?.description }),
    },
  ],
})

store.notTranslated = !isTranslated

defineOgImage('Page', {
  headline: t('project.info.title'),
  title: content?.title ?? '',
  description: content
    ? t('project.description', { organization: content.organization, description: content.description })
    : '',
  ...(content?.image ? { image: content.image } : {}),
})

defineContentOgImageFrom(content)
</script>

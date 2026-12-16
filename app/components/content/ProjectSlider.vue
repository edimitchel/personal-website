<template>
  <section
    v-if="slides.length"
    class="py-4"
  >
    <h2 class="text-2xl font-bold m-0 mb-3 text-center text-ink">
      {{ title || text('experiences') }}
    </h2>
    <Carousel :items="slides">
      <template #default="{ item }">
        <NuxtLinkLocale
          :to="`/projects/${item.slug}`"
          class="absolute p-1 top-0 right-0 text-xl rounded-tr-md rounded-bl-md bg-ink/80 hover:bg-ink"
          :aria-label="item.title"
        >
          <UIcon
            name="i-ic-baseline-open-in-new"
            class="bg-paper"
          />
        </NuxtLinkLocale>
        <NuxtImg
          v-if="item.image"
          :src="item.image"
          class="hidden @md:block absolute bottom-2 right-2 w-15 max-h-20 object-contain pointer-events-none"
          :alt="item.title || ''"
        />
        <h2 class="text-lg font-semibold m-0 text-ink w-full pr-8 -my-1 truncate">
          {{ item.title }}
        </h2>
        <h4 class="text-sm font-normal m-0 text-ink">
          {{ item.organization }}
        </h4>
        <div class="text-xs text-tone-700">
          <template v-if="item.completedAt">
            <template v-if="item.startedAt">
              {{ formatDate(locale, item.startedAt) }} –
            </template>
            {{ formatDate(locale, item.completedAt) }}
          </template>
          <template v-else-if="item.startedAt">
            {{ formatDate(locale, item.startedAt) }} - {{ $t('project.info.inProgress') }}
          </template>
        </div>
        <p class="text-tone-600 grow m-0 my-1 leading-tight text-balance line-clamp-3 @md:pr-16">
          {{ item.description }}
        </p>
        <ProjectTechStack
          v-if="item.technologies?.length"
          :technologies="item.technologies"
          class="justify-start mr-15"
        />
      </template>
    </Carousel>
  </section>
</template>

<script setup lang="ts">
import Carousel from '~/components/Carousel.vue'
import { formatDate } from '~/components/Project/Header.vue'
import { transformProject } from '~/utils/transformProject'

export interface ProjectSlide {
  slug?: string
  title?: string
  organization?: string
  description?: string
  image?: string
  startedAt?: string
  completedAt?: string
  technologies?: string[]
}

const props = defineProps<{
  items?: ProjectSlide[]
  title?: string
}>()

const { locale } = useI18n()
const { text } = useContentText()
const { data: loaded } = useAsyncData('project-slides', async () => {
  try {
    const projects = await queryCollection('projects')
      .where('type', 'IN', ['consulting', 'experience'])
      .order('completedAt', 'DESC')
      .all()
    return projects.map(project => transformProject(project) as ProjectSlide)
  }
  catch {
    return []
  }
}, {
  immediate: !props.items?.length,
  default: () => [],
})

const slides = computed(() => {
  const source = props.items?.length ? props.items : (loaded.value ?? [])
  return source.map((item, index) => ({
    ...item,
    id: item.slug || item.title || String(index),
    title: item.title || '',
    description: item.description || '',
  }))
})
</script>

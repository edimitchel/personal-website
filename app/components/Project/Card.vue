<template>
  <NuxtLinkLocale
    :to="'/projects/' + project.slug"
    class="project-card group block p-3 py-4 bg-paper text-ink rounded-lg shadow-sm shadow-tone/40 hover:shadow-md transition-[box-shadow,transform] duration-300 ease-out hover:-translate-y-px"
  >
    <div class="flex items-start gap-3">
      <div class="w-18 flex flex-col items-center gap-1 text-ink">
        <img
          v-if="project.image"
          :src="project.image"
          :alt="project.title"
          class="w-16 h-auto object-contain flex-shrink-0"
          loading="lazy"
        >
        <div
          v-if="completedYear"
          class="text-sm"
        >
          {{ completedYear }}
        </div>
      </div>
      <div class="flex flex-col flex-1 min-w-0">
        <h3 class="project-card__title text-xl font-semibold text-ink">
          {{ project.title }}
        </h3>
        <p
          v-if="project.organization"
          class="text-sm font-bold text-tone-600 dark:text-tone-700"
        >
          {{ project.organization }}
        </p>
        <p class="text-sm text-tone-600 dark:text-tone-700 line-clamp-2">
          {{ project.description }}
        </p>
        <div
          v-if="project.technologies"
          class="flex flex-wrap gap-1 pt-2"
        >
          <TechStack
            :technologies="project.technologies"
            :hidden-more-than="4"
          />
        </div>
      </div>
    </div>
  </NuxtLinkLocale>
</template>

<script setup lang="ts">
import type { ProjectsCollectionItem } from '@nuxt/content'
import TechStack from './TechStack.vue'

interface Props {
  project: ProjectsCollectionItem & { slug: string }
}

const props = defineProps<Props>()

const completedYear = computed(() => {
  if (!props.project.completedAt) return null
  return new Date(props.project.completedAt).getUTCFullYear()
})
</script>

<style>
/* `.prose a` souligne et recolore tout le lien. La carte reste plate ;
   seul le titre se souligne au survol. */
.prose a.project-card {
  color: var(--site-ink);
  text-decoration: none;
}

.project-card:hover .project-card__title,
.project-card:focus-visible .project-card__title {
  text-decoration: underline;
  text-underline-offset: 2px;
}
</style>

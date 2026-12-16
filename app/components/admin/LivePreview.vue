<template>
  <section :class="bare ? '' : 'admin-col'">
    <header
      v-if="!bare"
      class="admin-col-head"
    >
      <span>{{ $t('admin.preview') }}</span>
    </header>
    <div :class="bare ? '' : 'admin-col-scroll admin-col-pad'">
      <div
        class="admin-preview prose max-w-[600px]"
        :class="bare ? '' : 'mx-auto'"
      >
        <h1
          v-if="pageTitle"
          class="mt-0 text-center text-balance"
        >
          {{ pageTitle }}
        </h1>
        <img
          v-if="thumbnail"
          :src="thumbnail"
          :alt="pageTitle || ''"
          class="my-2 w-full max-h-40 object-cover md:max-h-50"
          loading="lazy"
        >
        <Suspense>
          <Markdown
            :value="rendered"
            :components="components"
            :data="renderData"
          />
          <template #fallback>
            <USkeleton class="h-40 w-full" />
          </template>
        </Suspense>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { Markdown } from '@comark/vue'
import About from '~/components/content/About.vue'
import SkillGroup from '~/components/content/SkillGroup.vue'
import StackGroup from '~/components/content/StackGroup.vue'
import TechItem from '~/components/content/TechItem.vue'
import PassionCard from '~/components/content/PassionCard.vue'
import EnterpriseMission from '~/components/content/EnterpriseMission.vue'
import EnterpriseVision from '~/components/content/EnterpriseVision.vue'
import EnterpriseServices from '~/components/content/EnterpriseServices.vue'
import ServiceItem from '~/components/content/ServiceItem.vue'
import ContactForm from '~/components/ContactForm.vue'
import { transformProject } from '~/utils/transformProject'
import { mediaPreview } from '~~/shared/admin/media'

const props = defineProps<{
  source: string
  bare?: boolean
  doc?: Record<string, unknown>
  pageTitle?: string
  contentLocale?: 'fr' | 'en'
}>()

const contentLocale = computed(() => props.contentLocale)
provideContentLocale(contentLocale)

const thumbnail = computed(() => {
  const value = props.doc?.thumbnail
  return typeof value === 'string' ? mediaPreview(value) : ''
})

function withDocument(source: string) {
  const doc = props.doc
  if (!doc) {
    return source
  }
  return source.replace(/\{\{\s*\$doc\.([A-Za-z0-9_]+)\s*\}\}/g, (match, key: string) => {
    const value = doc[key]
    return value == null || value === '' ? match : String(value)
  })
}

const rendered = ref(withDocument(props.source))
const update = useDebounceFn((value: string) => {
  rendered.value = withDocument(value)
}, 120)

watch(() => [props.source, props.doc] as const, ([value]) => update(value))

const components: Record<string, Component> = {
  About,
  'about': About,
  SkillGroup,
  'skill-group': SkillGroup,
  StackGroup,
  'stack-group': StackGroup,
  TechItem,
  'tech-item': TechItem,
  PassionCard,
  'passion-card': PassionCard,
  EnterpriseMission,
  'enterprise-mission': EnterpriseMission,
  EnterpriseVision,
  'enterprise-vision': EnterpriseVision,
  EnterpriseServices,
  'enterprise-services': EnterpriseServices,
  ServiceItem,
  'service-item': ServiceItem,
  ContactForm,
  'contact-form': ContactForm,
}

const projects = await queryCollection('projects')
  .where('type', 'IN', ['consulting', 'experience'])
  .order('completedAt', 'DESC')
  .all()
  .catch(() => [])

const renderData = {
  experiences: projects.map(project => transformProject(project)),
}
</script>

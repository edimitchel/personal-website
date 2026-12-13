<template>
  <div
    v-if="active"
    class="prose text-ink"
  >
    <Suspense>
      <Markdown
        :value="rendered"
        :components="components"
        :data="data"
      />
    </Suspense>
  </div>
  <ContentRenderer
    v-else-if="value"
    :value="value"
    :data="data"
    class="prose text-ink"
  />
</template>

<script setup lang="ts">
import type { Component } from 'vue'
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

defineProps<{
  value?: object | null
  data?: object
}>()

const { active, markdown, frontmatter } = await useSitePreview()

function withDocument(source: string) {
  const doc = frontmatter.value
  if (!doc) {
    return source
  }
  return source.replace(/\{\{\s*\$doc\.([A-Za-z0-9_]+)\s*\}\}/g, (match, key: string) => {
    const value = doc[key]
    return value == null || value === '' ? match : String(value)
  })
}

const rendered = computed(() => withDocument(markdown.value ?? ''))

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
</script>

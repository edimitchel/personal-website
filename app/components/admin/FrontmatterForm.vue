<template>
  <div class="admin-meta">
    <div class="admin-meta-grid">
    <AdminFrontmatterField
      v-for="field in ordered"
      :key="field.key"
      v-model="model"
      :field="field"
      :locale="locale"
      :class="field.kind === 'text' || field.kind === 'article' ? 'is-wide' : undefined"
    />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ContentField } from '~~/shared/admin/collections'
import type { ContentLocale } from '~~/shared/admin/locales'

const props = defineProps<{
  fields: ContentField[]
  locale: ContentLocale
}>()

const model = defineModel<Record<string, unknown>>({ required: true })
defineModel<string>('extras', { required: true })

const hiddenKeys = new Set(['title', 'lang', 'draft'])
const ordered = computed(() => {
  const visible = props.fields.filter(field => !hiddenKeys.has(field.key))
  const text = visible.filter(field => field.kind === 'text')
  const rest = visible.filter(field => field.kind !== 'text')
  return [...text, ...rest]
})
</script>

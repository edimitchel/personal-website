<template>
  <div class="admin-doc">
    <AdminDocumentTitle
      v-if="!hasAbout"
      v-model="documentTitle"
      required
    >
      <UButton
        v-if="!documentTitle.trim() && laterHeading"
        class="self-start"
        color="neutral"
        variant="ghost"
        size="xs"
        :label="$t('admin.useHeading', { title: laterHeading })"
        @click="documentTitle = laterHeading"
      />
      <UButton
        v-else-if="!documentTitle.trim() && recordedTitle"
        class="self-start"
        color="neutral"
        variant="ghost"
        size="xs"
        :label="$t('admin.useRecorded', { title: recordedTitle })"
        @click="documentTitle = recordedTitle"
      />
    </AdminDocumentTitle>
    <AdminSlugField
      v-if="!hasAbout && hasSlug"
      v-model="slug"
      :title="documentTitle"
    />
    <AdminFrontmatterForm
      v-if="fields"
      v-model="form"
      v-model:extras="extras"
      :fields="visibleFields"
      :locale="locale"
    />
    <p
      v-if="hasAbout && !documentTitle.trim()"
      class="text-error text-[0.8125rem] leading-5"
    >
      {{ $t('admin.missingTitle') }}
    </p>
  </div>
    <AdminContentEditor
    v-if="!hideEditor"
    v-model="body"
    v-model:form="form"
    :reset-key="resetKey"
  />
</template>

<script setup lang="ts">
import type { ContentField } from '~~/shared/admin/collections'
import type { ContentLocale } from '~~/shared/admin/locales'

const props = defineProps<{
  hasAbout: boolean
  laterHeading: string
  recordedTitle: string
  fields?: ContentField[]
  hideEditor?: boolean
  locale: ContentLocale
  resetKey?: number
}>()

const visibleFields = computed(() => {
  const hidden = new Set(props.hasAbout ? ['title', 'description', 'slug'] : ['title', 'slug'])
  return (props.fields ?? []).filter(field => !hidden.has(field.key))
})
const hasSlug = computed(() => (props.fields ?? []).some(field => field.key === 'slug'))

const documentTitle = defineModel<string>('title', { required: true })
const body = defineModel<string>('body', { required: true })
const form = defineModel<Record<string, unknown>>('form', { required: true })
const extras = defineModel<string>('extras', { required: true })
const slug = computed({
  get: () => String(form.value.slug ?? ''),
  set: (value: string) => {
    form.value = { ...form.value, slug: value }
  },
})
</script>

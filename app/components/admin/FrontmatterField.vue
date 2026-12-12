<template>
  <UFormField
    :label="field.kind === 'boolean' ? undefined : $t(field.labelKey)"
    :name="field.key"
    size="sm"
    :ui="{ label: 'text-xs font-normal text-[var(--admin-muted)]' }"
    class="min-w-0"
  >
    <UCheckbox
      v-if="field.kind === 'boolean'"
      :model-value="model[field.key] === true"
      :label="$t(field.labelKey)"
      size="sm"
      @update:model-value="model[field.key] = $event === true"
    />
    <UInputTags
      v-else-if="field.kind === 'list'"
      :model-value="tags"
      :placeholder="$t('admin.addItem')"
      size="sm"
      variant="subtle"
      color="neutral"
      class="w-full"
      @update:model-value="model[field.key] = $event"
    />
    <USelect
      v-else-if="field.kind === 'enum'"
      :model-value="enumValue"
      :items="enumItems"
      :placeholder="$t('admin.unset')"
      size="sm"
      variant="subtle"
      color="neutral"
      class="w-full"
      @update:model-value="onEnum"
    />
    <UInputDate
      v-else-if="field.kind === 'date'"
      :model-value="dateValue"
      size="sm"
      variant="subtle"
      color="neutral"
      class="w-full"
      @update:model-value="onDate"
    />
    <UTextarea
      v-else-if="field.kind === 'text'"
      :model-value="text"
      :rows="2"
      autoresize
      size="sm"
      variant="subtle"
      color="neutral"
      class="w-full"
      @update:model-value="model[field.key] = String($event)"
    />
    <div
      v-else-if="isFile"
      class="flex min-w-0 items-center gap-2"
    >
      <img
        v-if="filePreview"
        :src="filePreview"
        alt=""
        class="size-9 shrink-0 rounded-md bg-[var(--ui-bg-accented)] object-contain"
      >
      <UFileUpload
        variant="button"
        size="xs"
        color="neutral"
        accept="image/*"
        :label="uploading ? $t('admin.uploading') : $t('admin.chooseFile')"
        :disabled="uploading"
        class="shrink-0"
        @update:model-value="onFile"
      />
      <span class="min-w-0 flex-1 truncate text-xs text-[var(--admin-muted)]">
        {{ text }}
      </span>
      <UButton
        v-if="text"
        icon="i-lucide-x"
        size="xs"
        color="neutral"
        variant="ghost"
        :aria-label="$t('admin.clearFile')"
        @click="model[field.key] = ''"
      />
    </div>
    <AdminArticlePicker
      v-else-if="field.kind === 'article'"
      :model-value="text"
      :locale="locale"
      @update:model-value="model[field.key] = $event"
    />
    <UInput
      v-else
      :model-value="text"
      :type="isUrl ? 'url' : 'text'"
      :icon="isUrl ? 'i-lucide-link' : undefined"
      size="sm"
      variant="subtle"
      color="neutral"
      class="w-full"
      @update:model-value="model[field.key] = String($event ?? '')"
    />
  </UFormField>
</template>

<script setup lang="ts">
import { parseDate } from '@internationalized/date'
import type { ContentField } from '~~/shared/admin/collections'
import type { ContentLocale } from '~~/shared/admin/locales'

const props = defineProps<{
  field: ContentField
  locale: ContentLocale
}>()

const model = defineModel<Record<string, unknown>>({ required: true })
const { t } = useI18n()
const toast = useToast()
const uploading = ref(false)

const fileKeys = new Set(['image', 'thumbnail'])
const isFile = computed(() => fileKeys.has(props.field.key))
const isUrl = computed(() => props.field.key === 'url')

const text = computed(() => {
  const value = model.value[props.field.key]
  return value === null || value === undefined ? '' : String(value)
})

const filePreview = computed(() => {
  const value = text.value.trim()
  if (value.startsWith('/') || value.startsWith('https://') || value.startsWith('http://')) {
    return value
  }
  return ''
})

const tags = computed(() => {
  const value = model.value[props.field.key]
  return Array.isArray(value) ? value.map(item => String(item)) : []
})

const enumValue = computed(() => text.value || undefined)

const enumItems = computed(() => {
  const items = (props.field.options ?? []).filter(item => item !== '')
  if (text.value && !items.includes(text.value)) {
    return [text.value, ...items]
  }
  return items
})

const dateValue = computed(() => {
  const raw = text.value.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return undefined
  }
  try {
    return parseDate(raw)
  }
  catch {
    return undefined
  }
})

function onEnum(value: unknown) {
  model.value[props.field.key] = value == null || value === '' ? undefined : String(value)
}

function onDate(value: unknown) {
  if (value && typeof value === 'object' && 'year' in value && 'month' in value && 'day' in value) {
    model.value[props.field.key] = String(value)
    return
  }
  model.value[props.field.key] = ''
}

async function onFile(value: File | File[] | null | undefined) {
  const file = Array.isArray(value) ? value[0] : value
  if (!(file instanceof File) || uploading.value) {
    return
  }
  uploading.value = true
  try {
    const body = new FormData()
    body.append('file', file)
    const result = await $fetch<{ path: string }>('/api/admin/media', {
      method: 'POST',
      body,
    })
    model.value[props.field.key] = result.path
  }
  catch {
    toast.add({ title: t('admin.uploadError'), color: 'error' })
  }
  finally {
    uploading.value = false
  }
}
</script>

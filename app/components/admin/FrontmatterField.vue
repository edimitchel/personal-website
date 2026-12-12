<template>
  <UFormField
    :label="field.kind === 'boolean' ? undefined : $t(field.labelKey)"
    :name="field.key"
    size="sm"
    :ui="{ label: 'text-xs font-normal text-[var(--admin-muted)]' }"
    class="min-w-0"
  >
    <USwitch
      v-if="field.kind === 'boolean'"
      :model-value="model[field.key] === true"
      :label="$t(field.labelKey)"
      size="sm"
      color="neutral"
      @update:model-value="model[field.key] = $event === true"
    />
    <UInputTags
      v-else-if="field.kind === 'list'"
      :model-value="tags"
      :placeholder="$t('admin.addItem')"
      :icon="listIcon"
      add-on-blur
      add-on-paste
      size="sm"
      variant="subtle"
      color="neutral"
      class="w-full"
      @update:model-value="model[field.key] = $event"
    />
    <USelectMenu
      v-else-if="field.kind === 'enum'"
      :model-value="enumValue"
      :items="enumItems"
      value-key="value"
      :icon="enumIcon"
      :search-input="enumItems.length > 8"
      :placeholder="$t('admin.unset')"
      clear
      size="sm"
      variant="subtle"
      color="neutral"
      class="w-full"
      @update:model-value="onEnum"
    />
    <AdminDateField
      v-else-if="field.kind === 'date'"
      :model-value="text"
      @update:model-value="model[field.key] = $event"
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
    <UInputNumber
      v-else-if="field.key === 'duration'"
      :model-value="durationValue"
      :min="0"
      :step="1"
      disable-wheel-change
      size="sm"
      variant="subtle"
      color="neutral"
      class="w-full"
      @update:model-value="onDuration"
    />
    <UInput
      v-else
      :model-value="text"
      :type="isUrl ? 'url' : 'text'"
      :icon="stringIcon"
      size="sm"
      variant="subtle"
      color="neutral"
      class="w-full"
      @update:model-value="model[field.key] = String($event ?? '')"
    >
      <template
        v-if="linkable"
        #trailing
      >
        <UButton
          :to="text"
          external
          target="_blank"
          icon="i-lucide-external-link"
          size="xs"
          color="neutral"
          variant="link"
          class="px-0"
          :aria-label="$t('admin.openLink')"
        />
      </template>
    </UInput>
  </UFormField>
</template>

<script setup lang="ts">
import type { ContentField } from '~~/shared/admin/collections'
import type { ContentLocale } from '~~/shared/admin/locales'

const props = defineProps<{
  field: ContentField
  locale: ContentLocale
}>()

const model = defineModel<Record<string, unknown>>({ required: true })
const { t, te } = useI18n()
const toast = useToast()
const uploading = ref(false)

const fileKeys = new Set(['image', 'thumbnail'])
const isFile = computed(() => fileKeys.has(props.field.key))
const isUrl = computed(() => props.field.key === 'url')

const stringIcons: Record<string, string> = {
  url: 'i-lucide-link',
  author: 'i-lucide-user',
  organization: 'i-lucide-building-2',
  name: 'i-lucide-user',
}

const listIcons: Record<string, string> = {
  categories: 'i-lucide-folder',
  tags: 'i-lucide-tags',
  technologies: 'i-lucide-cpu',
  authors: 'i-lucide-users',
}

const enumIcons: Record<string, string> = {
  type: 'i-lucide-shapes',
  status: 'i-lucide-circle-dashed',
}

const optionIcons: Record<string, Record<string, string>> = {
  type: {
    application: 'i-lucide-app-window',
    website: 'i-lucide-globe',
    consulting: 'i-lucide-messages-square',
    experience: 'i-lucide-briefcase',
    static: 'i-lucide-file-code',
  },
  status: {
    'published': 'i-lucide-globe',
    'draft': 'i-lucide-pencil',
    'stand by': 'i-lucide-pause',
    'completed': 'i-lucide-circle-check',
    'closed': 'i-lucide-lock',
    'private': 'i-lucide-eye-off',
  },
}

const stringIcon = computed(() => stringIcons[props.field.key])
const listIcon = computed(() => listIcons[props.field.key])
const enumIcon = computed(() => enumIcons[props.field.key])

const text = computed(() => {
  const value = model.value[props.field.key]
  return value === null || value === undefined ? '' : String(value)
})

const linkable = computed(() => {
  if (!isUrl.value) {
    return false
  }
  try {
    const url = new URL(text.value.trim())
    return url.protocol === 'http:' || url.protocol === 'https:'
  }
  catch {
    return false
  }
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

const durationValue = computed(() => {
  const raw = text.value.trim()
  if (!raw) {
    return undefined
  }
  const numeric = Number(raw)
  return Number.isFinite(numeric) ? numeric : undefined
})

const enumValue = computed(() => text.value || undefined)

function optionLabel(value: string) {
  const key = `admin.options.${props.field.key}.${value}`
  return te(key) ? t(key) : value
}

const enumItems = computed(() => {
  const items = (props.field.options ?? []).filter(item => item !== '')
  const values = text.value && !items.includes(text.value) ? [text.value, ...items] : items
  return values.map((value) => {
    const icon = optionIcons[props.field.key]?.[value]
    return icon
      ? { label: optionLabel(value), value, icon }
      : { label: optionLabel(value), value }
  })
})

function onEnum(value: unknown) {
  model.value[props.field.key] = value == null || value === '' ? undefined : String(value)
}

function onDuration(value: number | null | undefined) {
  const next = value == null || Number.isNaN(value) ? '' : String(value)
  if (next === text.value) {
    return
  }
  model.value[props.field.key] = next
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

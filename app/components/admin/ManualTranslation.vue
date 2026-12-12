<template>
  <USlideover
    v-model:open="open"
    :title="$t('admin.manual.title', { locale: targetLabel })"
    :description="$t('admin.manual.description', { source: sourceLabel })"
    :ui="{ content: 'max-w-xl' }"
  >
    <template #body>
      <UAlert
        v-if="!hasAnything"
        color="neutral"
        variant="subtle"
        icon="i-lucide-file-text"
        :title="$t('admin.manual.empty')"
      />
      <div
        v-else
        class="flex flex-col gap-5"
      >
        <div class="flex items-center justify-between gap-3">
          <p class="text-sm text-[var(--admin-muted)]">
            {{ $t('admin.manual.progress', { done, total }) }}
          </p>
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-copy"
            :label="$t('admin.manual.copy')"
            @click="copySources"
          />
        </div>

        <UFormField :label="$t('admin.fields.title')">
          <template
            v-if="source.title"
            #description
          >
            <span class="whitespace-pre-wrap">{{ source.title }}</span>
          </template>
          <UInput
            v-model="title"
            size="sm"
            variant="subtle"
            color="neutral"
            class="w-full"
            :placeholder="$t('admin.manual.placeholder')"
          />
        </UFormField>

        <UFormField
          v-if="showDescription"
          :label="$t('admin.fields.description')"
        >
          <template #description>
            <span class="whitespace-pre-wrap">{{ sourceDescription }}</span>
          </template>
          <UTextarea
            v-model="description"
            :rows="3"
            autoresize
            size="sm"
            variant="subtle"
            color="neutral"
            class="w-full"
            :placeholder="$t('admin.manual.placeholder')"
          />
        </UFormField>

        <UFormField
          v-if="showName"
          :label="$t('admin.fields.name')"
        >
          <template #description>
            <span>{{ sourceName }}</span>
          </template>
          <UInput
            v-model="name"
            size="sm"
            variant="subtle"
            color="neutral"
            class="w-full"
            :placeholder="$t('admin.manual.placeholder')"
          />
        </UFormField>

        <UFormField
          v-for="list in lists"
          :key="list.key"
          :label="$t(list.labelKey)"
          :description="$t('admin.manual.listsHint')"
        >
          <UInputTags
            v-model="list.values"
            :icon="listIcon(list.key)"
            add-on-blur
            add-on-paste
            size="sm"
            variant="subtle"
            color="neutral"
            class="w-full"
            :placeholder="$t('admin.addItem')"
          />
        </UFormField>

        <section
          v-for="group in work"
          :key="group.id"
          class="flex flex-col gap-3 rounded-lg border border-[var(--admin-line)] p-3"
        >
          <p class="text-xs font-medium text-[var(--admin-muted)]">
            {{ $t(`admin.manual.blocks.${group.kind}`) }}
            <span v-if="group.name"> · {{ group.name }}</span>
          </p>
          <div
            v-for="row in group.rows"
            :key="row.id"
            class="flex flex-col gap-1.5"
          >
            <p class="text-xs text-[var(--admin-muted)]">
              {{ rowLabel(row) }}
            </p>
            <p class="border-s-2 border-[var(--admin-line)] ps-2 text-sm whitespace-pre-wrap">
              {{ row.source }}
            </p>
            <UTextarea
              v-if="row.editable && isLong(row)"
              v-model="row.value"
              :rows="2"
              autoresize
              size="sm"
              variant="subtle"
              color="neutral"
              class="w-full"
              :placeholder="$t('admin.manual.placeholder')"
              :aria-label="rowLabel(row)"
            />
            <UInput
              v-else-if="row.editable"
              v-model="row.value"
              size="sm"
              variant="subtle"
              color="neutral"
              class="w-full"
              :placeholder="$t('admin.manual.placeholder')"
              :aria-label="rowLabel(row)"
            />
            <p
              v-else
              class="text-xs text-[var(--admin-muted)]"
            >
              {{ $t('admin.manual.keptCode') }}
            </p>
          </div>
        </section>

        <UCollapsible v-if="kept.length || locked.length">
          <UButton
            color="neutral"
            variant="ghost"
            size="xs"
            class="px-0"
            trailing-icon="i-lucide-chevron-down"
            :label="$t('admin.manual.keptTitle')"
          />
          <template #content>
            <p class="mt-2 text-xs text-[var(--admin-muted)]">
              {{ $t('admin.manual.keptHint') }}
            </p>
            <dl class="mt-3 grid gap-1.5">
              <div
                v-for="item in kept"
                :key="item.key"
                class="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2 text-xs"
              >
                <dt class="text-[var(--admin-muted)]">
                  {{ $t(item.labelKey) }}
                </dt>
                <dd class="truncate">
                  {{ item.value === 'true' ? '✓' : item.value }}
                </dd>
              </div>
            </dl>
            <pre
              v-for="group in locked"
              :key="group.id"
              class="mt-3 overflow-auto text-xs whitespace-pre-wrap"
            >{{ group.rows.map(row => row.source).join('\n') }}</pre>
          </template>
        </UCollapsible>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          :label="$t('admin.cancel')"
          @click="open = false"
        />
        <UButton
          icon="i-lucide-arrow-right"
          :label="$t('admin.manual.apply')"
          :disabled="!title.trim()"
          @click="apply"
        />
      </div>
    </template>
  </USlideover>
</template>

<script setup lang="ts">
import type { ContentField } from '~~/shared/admin/collections'
import type { ContentLocale } from '~~/shared/admin/locales'
import {
  applyManualGroups,
  keptEntries,
  listValues,
  manualGroups,
  prefillGroups,
  targetExtras,
  translatedListKeys,
  type ManualField,
  type ManualGroup,
  type TranslationDocument,
} from '~~/shared/admin/manual-translation'

const props = defineProps<{
  sourceLocale: ContentLocale
  targetLocale: ContentLocale
  source: TranslationDocument
  target: TranslationDocument
  fields: ContentField[]
}>()

const emit = defineEmits<{
  apply: [draft: TranslationDocument]
}>()

const open = defineModel<boolean>('open', { required: true })
const { t } = useI18n()

const title = ref('')
const description = ref('')
const name = ref('')
const groups = ref<ManualGroup[]>([])
const lists = ref<{ key: string, labelKey: string, values: string[] }[]>([])

const sourceLabel = computed(() => t(`admin.locales.${props.sourceLocale}`))
const targetLabel = computed(() => t(`admin.locales.${props.targetLocale}`))
const sourceDescription = computed(() => String(props.source.form.description ?? ''))
const sourceName = computed(() => String(props.source.form.name ?? ''))
const showDescription = computed(() => sourceDescription.value.trim().length > 0 || String(props.target.form.description ?? '').trim().length > 0)
const showName = computed(() => sourceName.value.trim().length > 0 || String(props.target.form.name ?? '').trim().length > 0)
const kept = computed(() => keptEntries(props.fields, props.source.form))
const work = computed(() => groups.value.filter(group => group.rows.some(row => row.editable)))
const locked = computed(() => groups.value.filter(group => group.rows.every(row => !row.editable)))
const tracked = computed(() => {
  const items = [Boolean(title.value.trim())]
  if (showDescription.value) {
    items.push(Boolean(description.value.trim()))
  }
  if (showName.value) {
    items.push(Boolean(name.value.trim()))
  }
  for (const group of work.value) {
    for (const row of group.rows) {
      if (row.editable) {
        items.push(Boolean(row.value.trim()))
      }
    }
  }
  return items
})
const done = computed(() => tracked.value.filter(Boolean).length)
const total = computed(() => tracked.value.length)
const hasAnything = computed(() => Boolean(
  props.source.title.trim()
  || props.source.body.trim()
  || showDescription.value
  || showName.value
  || lists.value.length,
))

const listIcons: Record<string, string> = {
  categories: 'i-lucide-folder',
  tags: 'i-lucide-tags',
  technologies: 'i-lucide-cpu',
}

function listIcon(key: string) {
  return listIcons[key]
}

function rowLabel(row: ManualField) {
  if (row.kind === 'attribute') {
    return row.label
  }
  return t(`admin.manual.kinds.${row.kind}`)
}

function isLong(row: ManualField) {
  return row.kind === 'text' || row.source.includes('\n') || row.source.length > 90
}

function different(source: string, target: string) {
  const next = target.trim()
  return next && next !== source.trim() ? next : ''
}

function rebuild() {
  groups.value = prefillGroups(props.source.body, props.target.body, manualGroups(props.source.body))
  title.value = different(props.source.title, props.target.title)
  description.value = different(sourceDescription.value, String(props.target.form.description ?? ''))
  name.value = different(sourceName.value, String(props.target.form.name ?? ''))
  const translated = new Set<string>(translatedListKeys)
  lists.value = props.fields.flatMap((field) => {
    if (field.kind !== 'list' || !translated.has(field.key)) {
      return []
    }
    const sourceValues = listValues(props.source.form[field.key])
    const targetValues = listValues(props.target.form[field.key])
    if (!sourceValues.length && !targetValues.length) {
      return []
    }
    const same = sourceValues.join('\0') === targetValues.join('\0')
    return [{
      key: field.key,
      labelKey: field.labelKey,
      values: targetValues.length && !same ? [...targetValues] : [...sourceValues],
    }]
  })
}

function copySources() {
  if (!title.value.trim()) {
    title.value = props.source.title
  }
  if (showDescription.value && !description.value.trim()) {
    description.value = sourceDescription.value
  }
  if (showName.value && !name.value.trim()) {
    name.value = sourceName.value
  }
  for (const group of groups.value) {
    for (const row of group.rows) {
      if (row.editable && !row.value.trim()) {
        row.value = row.source
      }
    }
  }
}

function apply() {
  const nextTitle = title.value.trim()
  if (!nextTitle) {
    return
  }
  const form: Record<string, unknown> = { ...props.source.form, lang: props.targetLocale, title: nextTitle }
  if (showDescription.value) {
    form.description = description.value.trim() || sourceDescription.value
  }
  if (showName.value) {
    form.name = name.value.trim() || sourceName.value
  }
  for (const list of lists.value) {
    form[list.key] = [...list.values]
  }
  emit('apply', {
    title: nextTitle,
    body: applyManualGroups(props.source.body, groups.value),
    form,
    extras: targetExtras(props.source.extras),
  })
}

watch(open, (isOpen) => {
  if (isOpen) {
    rebuild()
  }
}, { immediate: true })
</script>

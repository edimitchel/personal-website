<template>
  <UDashboardPanel :ui="{ root: 'min-h-0 flex-1', body: 'min-h-0 flex-1 gap-0 overflow-hidden p-0 sm:gap-0 sm:p-0' }">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :ui="{ root: 'px-6 sm:px-6', right: 'gap-2' }"
      >
        <template #title>
          <UBreadcrumb
            :items="crumbs"
            :ui="{ separatorIcon: 'size-3.5', list: 'gap-1' }"
          />
        </template>
        <template #right>
          <div class="admin-segment">
            <UTooltip
              v-for="item in layoutModes"
              :key="item.id"
              :text="item.label"
            >
              <UButton
                color="neutral"
                size="sm"
                :variant="layoutMode === item.id ? 'soft' : 'ghost'"
                :icon="item.icon"
                :aria-label="item.label"
                :aria-pressed="layoutMode === item.id"
                @click="layoutMode = item.id"
              >
                <span class="hidden lg:inline">{{ item.label }}</span>
              </UButton>
            </UTooltip>
          </div>
          <UBadge
            v-if="dirty"
            class="hidden md:inline-flex"
            color="warning"
            variant="subtle"
            size="sm"
            :label="$t('admin.unsaved')"
          />
          <UTooltip
            v-if="data?.draft"
            :text="$t('admin.discard')"
          >
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-lucide-trash-2"
              :aria-label="$t('admin.discard')"
              :loading="pendingAction === 'discard'"
              @click="discardOpen = true"
            />
          </UTooltip>
          <span
            class="admin-sep"
            aria-hidden="true"
          />
          <div class="flex items-center gap-0.5">
            <UTooltip :text="publishHint">
              <UButton
                color="neutral"
                variant="ghost"
                size="sm"
                icon="i-lucide-upload"
                :aria-label="$t('admin.publish')"
                :disabled="!data?.draft || dirty || pendingAction !== ''"
                :loading="pendingAction === 'publish'"
                @click="publish"
              />
            </UTooltip>
            <UTooltip :text="canSave ? $t('admin.save') : $t('admin.missingTitle')">
              <UButton
                size="sm"
                icon="i-lucide-save"
                :aria-label="$t('admin.save')"
                :disabled="!canSave || pendingAction !== ''"
                :loading="pendingAction === 'save'"
                @click="save"
              />
            </UTooltip>
          </div>
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div
        v-if="!path || error"
        class="admin-page"
      >
        <UAlert
          color="error"
          variant="subtle"
          icon="i-lucide-file-warning"
          :title="$t('admin.notFound')"
        />
      </div>

      <div
        v-else-if="status === 'pending' && !data"
        class="admin-page"
      >
        <USkeleton class="h-8 w-48" />
        <USkeleton class="h-64" />
      </div>

      <USplitter
        v-else-if="layoutMode === 'simple'"
        id="admin-editor-simple"
        auto-save-id="admin-editor-simple"
        class="h-full min-h-0"
        :orientation="wide ? 'horizontal' : 'vertical'"
        :items="simpleItems"
        :ui="splitUi"
      >
        <template #editor>
          <section class="admin-col">
            <header class="admin-col-head">
              <span class="truncate">{{ localeLabel }}</span>
            </header>
            <div class="admin-col-scroll">
              <AdminDocumentFields
                v-model:title="documentTitle"
                v-model:body="body"
                v-model:form="form"
                v-model:extras="extrasText"
                :has-about="hasAbout"
                :later-heading="laterHeading"
                :recorded-title="recordedTitle"
                :fields="data?.fields"
              />
            </div>
          </section>
        </template>
        <template #preview>
          <AdminLivePreview
            :source="previewSource"
            :doc="previewDoc"
          />
        </template>
      </USplitter>

      <USplitter
        v-else
        id="admin-editor-stack"
        class="h-full min-h-0"
        orientation="vertical"
        :auto-save-id="layoutMode === 'quad' ? 'admin-editor-quad' : undefined"
        :items="stackItems"
        :ui="splitUi"
      >
        <template #editors>
          <USplitter
            id="admin-editor-pair"
            auto-save-id="admin-editor-pair"
            class="h-full min-h-0"
            :orientation="wide ? 'horizontal' : 'vertical'"
            :items="pairItems"
            :ui="splitUi"
          >
            <template
              v-for="side in sides"
              :key="side.slot"
              #[side.slot]
            >
              <section
                v-if="side.kind === 'current'"
                class="admin-col"
              >
                <header class="admin-col-head">
                  <span class="truncate">{{ localeLabel }}</span>
                </header>
                <div
                  :ref="(el) => setEditorScroll(side.slot, el)"
                  class="admin-col-scroll"
                >
                  <AdminDocumentFields
                    v-model:title="documentTitle"
                    v-model:body="body"
                    v-model:form="form"
                    v-model:extras="extrasText"
                    :has-about="hasAbout"
                    :later-heading="laterHeading"
                    :recorded-title="recordedTitle"
                    :fields="data?.fields"
                  />
                </div>
              </section>
              <section
                v-else
                class="admin-col"
              >
                <header class="admin-col-head">
                  <span class="truncate">{{ otherLabel }}</span>
                  <UButton
                    class="ms-auto"
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide-pencil"
                    :label="$t('admin.open')"
                    @click="openOther"
                  />
                </header>
                <div
                  :ref="(el) => setEditorScroll(side.slot, el)"
                  class="admin-col-scroll"
                >
                  <AdminLocaleEditor
                    v-if="otherPath"
                    v-model:markdown="otherMarkdown"
                    v-model:doc="otherDoc"
                    :collection="collection"
                    :path="otherPath"
                    :fields="data?.fields"
                  />
                </div>
              </section>
            </template>
            <template #resize-handle>
              <UTooltip :text="$t('admin.suggestRight')">
                <UButton
                  class="absolute z-10"
                  :class="wide ? 'top-3 left-1/2 -translate-x-1/2' : 'top-1/2 left-3 -translate-y-1/2'"
                  color="neutral"
                  variant="outline"
                  size="sm"
                  icon="i-lucide-arrow-right"
                  :aria-label="$t('admin.suggestRight')"
                  :loading="suggesting"
                  @pointerdown.stop
                  @mousedown.stop
                  @touchstart.stop
                  @click.stop="suggestRight"
                />
              </UTooltip>
            </template>
          </USplitter>
        </template>
        <template
          v-if="layoutMode === 'quad'"
          #previews
        >
          <USplitter
            id="admin-editor-previews"
            auto-save-id="admin-editor-previews"
            class="h-full min-h-0"
            :orientation="wide ? 'horizontal' : 'vertical'"
            :items="previewItems"
            :ui="splitUi"
          >
            <template #fr>
              <section class="admin-col">
                <header class="admin-col-head">
                  <span>{{ $t('admin.preview') }} · {{ $t('admin.locales.fr') }}</span>
                </header>
                <div
                  ref="previewFrScroll"
                  class="admin-col-scroll admin-col-pad"
                >
                  <AdminLivePreview
                    bare
                    :source="frenchMarkdown"
                    :doc="frenchDoc"
                  />
                </div>
              </section>
            </template>
            <template #en>
              <section class="admin-col">
                <header class="admin-col-head">
                  <span>{{ $t('admin.preview') }} · {{ $t('admin.locales.en') }}</span>
                </header>
                <div
                  ref="previewEnScroll"
                  class="admin-col-scroll admin-col-pad"
                >
                  <AdminLivePreview
                    bare
                    :source="englishMarkdown"
                    :doc="englishDoc"
                  />
                </div>
              </section>
            </template>
          </USplitter>
        </template>
      </USplitter>

      <UModal
        v-model:open="discardOpen"
        :title="$t('admin.discardTitle')"
        :description="$t('admin.discardDescription')"
      >
        <template #footer>
          <UButton
            color="neutral"
            variant="ghost"
            :label="$t('admin.cancel')"
            @click="discardOpen = false"
          />
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            :label="$t('admin.discardConfirm')"
            :loading="pendingAction === 'discard'"
            @click="discard"
          />
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>

<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { isContentCollection } from '~~/shared/admin/collections'
import { mergeFrontmatter, splitFrontmatter } from '~~/shared/admin/document'
import { ensureHeading, inspectHeading } from '~~/shared/admin/heading'
import { fileStemFromPath, isFileStem, pathForLocale, type ContentLocale } from '~~/shared/admin/locales'

definePageMeta({
  layout: 'admin',
  auth: 'user',
})
defineI18nRoute(false)

const route = useRoute()
const { t } = useI18n()
const toast = useToast()
const collection = computed(() => String(route.params.collection))
const path = computed(() => String(route.query.path ?? ''))

const form = ref<Record<string, unknown>>({})
const extrasText = ref('{}')
const body = ref('')
const documentTitle = ref('')
const laterHeading = ref('')
const recordedTitle = ref('')
const snapshot = ref('')
const pendingAction = ref('')
const discardOpen = ref(false)

const layoutMode = ref<'simple' | 'double' | 'quad'>('simple')
const suggesting = ref(false)
const otherMarkdown = ref('')
const otherDoc = ref<Record<string, unknown>>({})
const wide = useMediaQuery('(min-width: 64rem)')
const splitUi = {
  root: 'h-full min-h-0',
  panel: 'min-h-0 min-w-0',
  handle: 'bg-[var(--admin-line)]',
}
const simpleItems = [
  { id: 'editor', slot: 'editor', minSize: 30, defaultSize: 68 },
  { id: 'preview', slot: 'preview', minSize: 16, defaultSize: 32 },
]
const pairItems = [
  { id: 'french', slot: 'french', minSize: 20, defaultSize: 50 },
  { id: 'english', slot: 'english', minSize: 20, defaultSize: 50 },
]
const previewItems = [
  { id: 'fr', slot: 'fr', minSize: 20, defaultSize: 50 },
  { id: 'en', slot: 'en', minSize: 20, defaultSize: 50 },
]
const stackItems = computed(() => layoutMode.value === 'quad'
  ? [
      { id: 'editors', slot: 'editors', minSize: 28, defaultSize: 64 },
      { id: 'previews', slot: 'previews', minSize: 16, defaultSize: 36 },
    ]
  : [
      { id: 'editors', slot: 'editors', minSize: 100, defaultSize: 100 },
    ])
const frenchEditor = ref<HTMLElement | null>(null)
const englishEditor = ref<HTMLElement | null>(null)
const previewFrScroll = ref<HTMLElement | null>(null)
const previewEnScroll = ref<HTMLElement | null>(null)

function setEditorScroll(slot: 'french' | 'english', element: unknown) {
  const node = element instanceof HTMLElement ? element : null
  if (slot === 'french') {
    frenchEditor.value = node
  }
  else {
    englishEditor.value = node
  }
}

useSyncedScroll(computed(() => layoutMode.value === 'simple' ? [] : [frenchEditor.value, englishEditor.value]))
useSyncedScroll(computed(() => layoutMode.value === 'quad' ? [previewFrScroll.value, previewEnScroll.value] : []))
const layoutModes = computed(() => [
  { id: 'simple' as const, icon: 'i-lucide-panel-right', label: t('admin.layoutSimple') },
  { id: 'double' as const, icon: 'i-lucide-columns-2', label: t('admin.layoutDouble') },
  { id: 'quad' as const, icon: 'i-lucide-layout-grid', label: t('admin.layoutQuad') },
])
const currentLocale = computed<ContentLocale>(() => path.value.includes('/fr/') ? 'fr' : 'en')
const otherLocale = computed<ContentLocale>(() => currentLocale.value === 'fr' ? 'en' : 'fr')
const sides = computed(() => {
  const french = currentLocale.value === 'fr' ? 'current' : 'other'
  const english = french === 'current' ? 'other' : 'current'
  return [
    { slot: 'french' as const, kind: french as 'current' | 'other' },
    { slot: 'english' as const, kind: english as 'current' | 'other' },
  ]
})
const localeLabel = computed(() => t(`admin.locales.${currentLocale.value}`))
const otherLabel = computed(() => t(`admin.locales.${otherLocale.value}`))
const fileStem = computed(() => {
  if (!isContentCollection(collection.value) || !path.value) {
    return ''
  }
  return fileStemFromPath(collection.value, path.value)
})
const otherPath = computed(() => {
  if (!isContentCollection(collection.value) || !isFileStem(fileStem.value)) {
    return ''
  }
  return pathForLocale(collection.value, fileStem.value, otherLocale.value)
})
const frenchMarkdown = computed(() => currentLocale.value === 'fr' ? previewSource.value : otherMarkdown.value)
const englishMarkdown = computed(() => currentLocale.value === 'en' ? previewSource.value : otherMarkdown.value)
const hasAbout = computed(() => /::about\b/i.test(body.value))
const previewSource = computed(() => {
  if (hasAbout.value || !documentTitle.value.trim()) {
    return body.value
  }
  return `# ${documentTitle.value.trim()}\n\n${body.value}`
})
const previewDoc = computed(() => ({
  ...form.value,
  title: documentTitle.value,
}))
const frenchDoc = computed(() => currentLocale.value === 'fr' ? previewDoc.value : otherDoc.value)
const englishDoc = computed(() => currentLocale.value === 'en' ? previewDoc.value : otherDoc.value)
const canSave = computed(() => Boolean(documentTitle.value.trim()))

const { data, error, refresh, status } = await useFetch('/api/admin/document', {
  query: computed(() => ({
    collection: collection.value,
    path: path.value,
  })),
  immediate: path.value.length > 0,
  watch: [path, collection],
})

const heading = computed(() => {
  const title = form.value.title
  if (typeof title === 'string' && title.trim()) {
    return title.trim()
  }
  return path.value.split('/').at(-1) || t('admin.open')
})

const crumbs = computed(() => [
  { label: t('admin.title'), to: '/admin' },
  {
    label: isContentCollection(collection.value) ? t(`admin.collections.${collection.value}`) : collection.value,
    to: `/admin/${collection.value}`,
  },
  { label: heading.value },
])

const publishHint = computed(() => {
  const publishState = data.value?.publish
  if (!publishState) {
    return ''
  }
  if (!data.value?.draft) {
    return t('admin.reasons.no-draft')
  }
  return t('admin.publishLive')
})

const dirty = computed(() => snapshot.value !== currentSnapshot())

function currentSnapshot() {
  return JSON.stringify({
    form: form.value,
    extras: extrasText.value,
    body: body.value,
    title: documentTitle.value,
  })
}

watch(data, async (document) => {
  if (!document || !isContentCollection(document.collection)) {
    return
  }
  const source = document.draft ?? document.published
  const split = splitFrontmatter(document.collection, source?.frontmatter ?? {})
  form.value = split.fields
  extrasText.value = JSON.stringify(split.extras, null, 2)
  const sourceBody = source?.body ?? ''
  recordedTitle.value = String(split.fields.title ?? '')
  const heading = await inspectHeading(sourceBody)
  const aboutDocument = /::about\b/i.test(sourceBody)
  documentTitle.value = heading.title || (aboutDocument ? heading.later : '')
  laterHeading.value = aboutDocument ? '' : heading.later
  body.value = aboutDocument ? sourceBody : heading.rest
  // The editor normalizes the About block once while it mounts.
  setTimeout(() => {
    snapshot.value = currentSnapshot()
  }, 500)
}, { immediate: true })

watch(body, async (value) => {
  if (!/::about\b/i.test(value)) {
    return
  }
  const heading = await inspectHeading(value)
  const next = heading.title || heading.later
  if (next && next !== documentTitle.value) {
    documentTitle.value = next
  }
})

function readExtras() {
  const parsed = JSON.parse(extrasText.value || '{}') as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('json')
  }
  return parsed as Record<string, unknown>
}

async function save() {
  if (!isContentCollection(collection.value) || pendingAction.value || !canSave.value) {
    return
  }
  let extras: Record<string, unknown>
  try {
    extras = readExtras()
  }
  catch {
    toast.add({ title: t('admin.extrasInvalid'), color: 'error' })
    return
  }

  const title = documentTitle.value.trim()
  const draftBody = await ensureHeading(body.value, title)
  pendingAction.value = 'save'
  try {
    await $fetch('/api/admin/drafts', {
      method: 'PUT',
      body: {
        collection: collection.value,
        path: path.value,
        frontmatter: {
          ...mergeFrontmatter(collection.value, form.value, extras),
          title,
        },
        body: draftBody,
      },
    })
    await refresh()
    toast.add({ title: t('admin.saved'), color: 'success' })
  }
  catch {
    toast.add({ title: t('admin.saveError'), color: 'error' })
  }
  finally {
    pendingAction.value = ''
  }
}

async function discard() {
  const hadPublished = Boolean(data.value?.published)
  pendingAction.value = 'discard'
  try {
    await $fetch('/api/admin/drafts', {
      method: 'DELETE',
      query: {
        collection: collection.value,
        path: path.value,
      },
    })
    discardOpen.value = false
    toast.add({ title: t('admin.discarded'), color: 'success' })
    if (!hadPublished) {
      await navigateTo(`/admin/${collection.value}`)
      return
    }
    await refresh()
  }
  catch {
    toast.add({ title: t('admin.saveError'), color: 'error' })
  }
  finally {
    pendingAction.value = ''
  }
}

async function applyToCurrent(markdown: string) {
  const heading = await inspectHeading(markdown)
  if (heading.title) {
    documentTitle.value = heading.title
    body.value = heading.rest
    return
  }
  body.value = markdown
}

async function suggestRight() {
  if (suggesting.value) {
    return
  }
  const source = currentLocale.value === 'fr' ? previewSource.value : otherMarkdown.value
  const text = source.trim()
  if (!text) {
    return
  }
  suggesting.value = true
  try {
    const result = await $fetch('/api/admin/translate-fragment', {
      method: 'POST',
      body: {
        text,
        sourceLocale: 'fr',
        targetLocale: 'en',
      },
    })
    if (currentLocale.value === 'en') {
      await applyToCurrent(result.suggestion)
    }
    else {
      otherMarkdown.value = result.suggestion
    }
    toast.add({ title: t('admin.suggestionApplied'), color: 'neutral' })
  }
  catch {
    toast.add({ title: t('admin.translateUnavailable'), color: 'error' })
  }
  finally {
    suggesting.value = false
  }
}

function openOther() {
  if (!otherPath.value) {
    return
  }
  return navigateTo({
    path: `/admin/${collection.value}/edit`,
    query: { path: otherPath.value },
  })
}

async function publish() {
  if (!data.value?.draft || dirty.value || pendingAction.value) {
    return
  }
  pendingAction.value = 'publish'
  try {
    await $fetch('/api/admin/publish', {
      method: 'POST',
      body: {
        collection: collection.value,
        path: path.value,
      },
    })
    toast.add({
      title: t('admin.publishedOk'),
      color: 'success',
    })
    await refresh()
  }
  catch (cause: unknown) {
    const statusMessage = typeof cause === 'object' && cause && 'statusMessage' in cause
      ? String(cause.statusMessage)
      : 'github-write-failed'
    toast.add({
      title: t('admin.publishBlocked', { reason: t(`admin.reasons.${statusMessage}`) }),
      color: 'error',
    })
  }
  finally {
    pendingAction.value = ''
  }
}

defineShortcuts({
  meta_s: {
    usingInput: true,
    handler: () => {
      void save()
    },
  },
})

useHead({
  title: () => `${t('admin.title')} / ${heading.value}`,
})
</script>

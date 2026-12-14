<template>
  <UDashboardPanel :ui="{ root: 'min-h-0 flex-1', body: 'min-h-0 flex-1 gap-0 overflow-hidden p-0 sm:gap-0 sm:p-0' }">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :ui="{ root: 'px-6 sm:px-6', right: 'gap-2' }"
      >
        <template #title>
          <AdminBreadcrumb :current="heading" />
        </template>
        <template #right>
          <div
            class="admin-segment"
            role="radiogroup"
            :aria-label="$t('admin.layout')"
          >
            <UTooltip
              v-for="item in viewModes"
              :key="item.id"
              :text="item.label"
            >
              <button
                type="button"
                class="admin-segment-item"
                :class="{ 'is-active': viewMode === item.id }"
                role="radio"
                :aria-checked="viewMode === item.id"
                :aria-label="item.label"
                @click="viewMode = item.id"
              >
                <UIcon
                  :name="item.icon"
                  class="size-4"
                />
              </button>
            </UTooltip>
          </div>
          <div
            v-if="viewMode !== 'edit'"
            class="admin-segment"
            role="radiogroup"
            :aria-label="$t('admin.previewSize')"
          >
            <UTooltip
              v-for="item in previewSizes"
              :key="item.id"
              :text="item.label"
            >
              <button
                type="button"
                class="admin-segment-item"
                :class="{ 'is-active': previewSize === item.id }"
                role="radio"
                :aria-checked="previewSize === item.id"
                :aria-label="item.label"
                @click="previewSize = item.id"
              >
                <UIcon
                  :name="item.icon"
                  class="size-4"
                />
              </button>
            </UTooltip>
          </div>
          <div
            class="admin-segment"
            role="radiogroup"
            :aria-label="$t('admin.languages')"
          >
            <UTooltip
              v-for="item in languageChoices"
              :key="item.id"
              :text="item.hint"
            >
              <button
                type="button"
                class="admin-segment-item"
                :class="{ 'is-active': languageMode === item.id, 'is-missing': item.id !== 'both' && !localeAvailable(item.id) }"
                role="radio"
                :aria-checked="languageMode === item.id"
                :aria-label="item.hint"
                @click="chooseLanguage(item.id)"
              >
                <UIcon
                  v-if="item.icon"
                  :name="item.icon"
                  class="size-4"
                />
                <span
                  v-else
                  class="admin-lang"
                >{{ item.label }}</span>
              </button>
            </UTooltip>
          </div>
          <UTooltip
            :text="$t('admin.unsavedHint')"
            :disabled="!dirty"
          >
            <span
              class="admin-dirty"
              :class="{ 'is-on': dirty }"
              role="status"
              :aria-label="dirty ? $t('admin.unsaved') : undefined"
            />
          </UTooltip>
          <UDropdownMenu
            :items="historyItems"
            :disabled="!historyItems.length"
          >
            <UTooltip :text="$t('admin.history')">
              <UButton
                color="neutral"
                variant="ghost"
                size="sm"
                icon="i-lucide-history"
                :aria-label="$t('admin.history')"
                :disabled="pendingAction !== '' || !historyItems.length"
              />
            </UTooltip>
          </UDropdownMenu>
          <UTooltip
            v-if="editorLive && data?.draft"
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
          <UTooltip :text="translateHint">
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-lucide-languages"
              :aria-label="translateHint"
              :disabled="!editorLive || pendingAction !== '' || localePending"
              :loading="translating"
              @click="translateOther"
            />
          </UTooltip>
          <UTooltip :text="$t('admin.openSiteHint')">
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-lucide-external-link"
              :aria-label="$t('admin.openSite')"
              :disabled="!editorLive || pendingAction !== ''"
              :loading="pendingAction === 'open'"
              @click="openOnSite"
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
                :disabled="!editorLive || !data?.draft || dirty || pendingAction !== ''"
                :loading="pendingAction === 'publish'"
                @click="publish"
              />
            </UTooltip>
            <UTooltip :text="canSave ? $t('admin.save') : $t('admin.missingTitle')">
              <UButton
                size="sm"
                icon="i-lucide-save"
                :aria-label="$t('admin.save')"
                :disabled="!editorLive || !canSave || pendingAction !== ''"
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
        v-if="!path || (documentSettled && !documentReady && error && !isBlankLocale && !localePending)"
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
        v-else-if="!documentReady && !isBlankLocale"
        class="admin-page"
        aria-busy="true"
        :aria-label="$t('admin.loading')"
      >
        <USkeleton class="h-9 w-2/3" />
        <USkeleton class="h-24" />
        <USkeleton class="h-64" />
      </div>

      <div
        v-else
        class="admin-stage"
        :class="{ 'has-preview': viewMode !== 'edit', 'has-editor': viewMode !== 'preview', 'is-both': languageMode === 'both', 'is-split': viewMode === 'both' || languageMode === 'both' }"
        :style="paneStyle"
      >
        <section
          v-for="locale in shownLocales"
          v-show="viewMode !== 'preview'"
          :key="locale"
          class="admin-col"
          :class="locale === 'fr' ? 'is-fr' : 'is-en'"
        >
          <header class="admin-col-head">
            <span class="truncate">{{ $t(`admin.locales.${locale}`) }}</span>
          </header>
          <div
            :ref="(el) => setEditorScroll(locale, el)"
            class="admin-col-scroll"
            :class="{ 'is-proposal-root': locale === 'fr' && showBlockProposals }"
          >
            <AdminDocumentFields
              v-if="locale === currentLocale"
              v-model:title="documentTitle"
              v-model:body="body"
              v-model:form="form"
              v-model:extras="extrasText"
              :has-about="hasAbout"
              :later-heading="laterHeading"
              :recorded-title="recordedTitle"
              :fields="editorFields"
              :locale="locale"
              :reset-key="editorReset"
            />
            <AdminLocaleEditor
              v-else-if="pathFor(locale)"
              v-model:markdown="otherMarkdown"
              v-model:doc="otherDoc"
              v-model:extras="otherExtras"
              v-model:proposal="otherProposal"
              :collection="collection"
              :path="pathFor(locale)"
              :fields="editorFields"
              :reset-key="otherReset"
              @loaded="captureOther"
            />
            <AdminBlockDiff
              v-if="locale === 'fr' && showBlockProposals"
              :french="sourceFor('fr')"
              :english="sourceFor('en')"
              :anchor="frenchEditor"
              :assisted="localeInfo?.translationReady === true"
              @update:english="applyEnglish"
            />
          </div>
        </section>
        <template v-if="viewMode !== 'edit' && languageMode === 'both'">
          <section class="admin-col is-preview-fr">
            <div
              ref="previewFrScroll"
              class="admin-col-scroll admin-col-pad"
            >
              <AdminPreviewFrame
                bare
                :source="sourceFor('fr')"
                :doc="docFor('fr')"
                :page-title="pageTitleFor('fr')"
                content-locale="fr"
                :size="previewSize"
              />
            </div>
          </section>
          <section class="admin-col is-preview-en">
            <div
              ref="previewEnScroll"
              class="admin-col-scroll admin-col-pad"
            >
              <AdminPreviewFrame
                bare
                :source="sourceFor('en')"
                :doc="docFor('en')"
                :page-title="pageTitleFor('en')"
                content-locale="en"
                :size="previewSize"
              />
            </div>
          </section>
        </template>
        <AdminPreviewFrame
          v-else-if="viewMode !== 'edit'"
          :source="previewSource"
          :doc="previewDoc"
          :page-title="pageTitleFor(currentLocale)"
          :content-locale="currentLocale"
          :size="previewSize"
        />
        <div
          v-if="languageMode === 'both' || viewMode === 'both'"
          class="admin-panes-v"
          @pointerdown="dragPane($event, 'col')"
        />
        <div
          v-if="languageMode === 'both' && viewMode === 'both'"
          class="admin-panes-h"
          @pointerdown="dragPane($event, 'row')"
        />
      </div>

      <UModal
        v-model:open="translateOpen"
        :title="$t('admin.translateOfferTitle', { locale: offerLabel })"
        :description="localeInfo?.translationReady
          ? $t('admin.translateOfferDescription', { locale: offerLabel, source: sourceLabel })
          : $t('admin.manual.offer', { locale: offerLabel, source: sourceLabel })"
      >
        <template #footer>
          <UButton
            color="neutral"
            variant="ghost"
            :label="$t('admin.translateOfferBlank')"
            :disabled="translating"
            @click="translateOpen = false"
          />
          <UButton
            v-if="localeInfo?.translationReady"
            icon="i-lucide-languages"
            :label="$t('admin.translateOfferRun')"
            :loading="translating"
            :disabled="!sourceLocale"
            @click="proposeTranslation"
          />
          <UButton
            v-else
            icon="i-lucide-pen-line"
            :label="$t('admin.manual.open')"
            :loading="translating"
            :disabled="!sourceLocale"
            @click="openManual(offerTarget)"
          />
        </template>
      </UModal>

      <AdminManualTranslation
        v-if="manualSource && manualTarget"
        v-model:open="manualOpen"
        :source="manualSource"
        :target="manualTarget"
        :source-locale="manualSourceLocale"
        :target-locale="manualTargetLocale"
        :fields="editorFields ?? []"
        @apply="applyManual"
      />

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
import { collectionDefinitions, isContentCollection } from '~~/shared/admin/collections'
import { mergeFrontmatter, splitFrontmatter } from '~~/shared/admin/document'
import type { TranslationDocument } from '~~/shared/admin/manual-translation'
import { articleDocument, ensureHeading, inspectHeading, withoutPageTitle } from '~~/shared/admin/heading'
import { contentLocales, fileStemFromPath, isFileStem, pathForLocale, type ContentLocale, type LocaleEntry } from '~~/shared/admin/locales'
import { publicContentPath } from '~~/shared/site/route-content'
import { blankColumn } from '~~/shared/admin/blocks'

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
const savedState = ref('')
const publicState = ref('')
const draftDiffersFromPublic = ref(false)
const loadedPath = ref('')
const editorReset = ref(0)
const otherReset = ref(0)
const pendingAction = ref('')
const discardOpen = ref(false)

const viewMode = ref<'edit' | 'both' | 'preview'>('both')
const previewSize = ref<'wide' | 'tablet' | 'phone'>('wide')
const languageMode = ref<'fr' | 'en' | 'both'>('both')
const translateOpen = ref(false)
const translating = ref(false)
const manualOpen = ref(false)
const manualSource = ref<TranslationDocument | null>(null)
const manualTarget = ref<TranslationDocument | null>(null)
const manualSourceLocale = ref<ContentLocale>('fr')
const manualTargetLocale = ref<ContentLocale>('en')
const otherProposal = ref<TranslationDocument | null>(null)
const offerLocale = ref<ContentLocale | null>(null)
const offered = ref<ContentLocale[]>([])
const otherMarkdown = ref('')
const otherDoc = ref<Record<string, unknown>>({})
const otherExtras = ref('{}')
const otherBaseline = ref('')
const otherDocBaseline = ref('{}')
const otherExtrasBaseline = ref('{}')
const otherCaptured = ref(false)
const colSize = ref(50)
const rowSize = ref(62)
const paneStyle = computed(() => {
  if (languageMode.value !== 'both' && viewMode.value !== 'both') {
    return undefined
  }
  return languageMode.value === 'both' && viewMode.value === 'both'
    ? { '--admin-col': `${colSize.value}%`, '--admin-row': `${rowSize.value}%` }
    : { '--admin-col': `${colSize.value}%` }
})
const viewModes = computed(() => [
  { id: 'edit' as const, icon: 'i-lucide-square-pen', label: t('admin.layoutEdit') },
  { id: 'both' as const, icon: 'i-lucide-panel-right', label: t('admin.layoutWithPreview') },
  { id: 'preview' as const, icon: 'i-lucide-eye', label: t('admin.layoutPreview') },
])
const previewSizes = computed(() => [
  { id: 'wide' as const, icon: 'i-lucide-monitor', label: t('admin.previewWide') },
  { id: 'tablet' as const, icon: 'i-lucide-tablet', label: t('admin.previewTablet') },
  { id: 'phone' as const, icon: 'i-lucide-smartphone', label: t('admin.previewPhone') },
])
const languageChoices = computed(() => [
  { id: 'fr' as const, label: 'FR', hint: localeAvailable('fr') ? t('admin.locales.fr') : t('admin.localeMissing.fr') },
  { id: 'both' as const, icon: 'i-lucide-columns-2', hint: t('admin.languagesBoth') },
  { id: 'en' as const, label: 'EN', hint: localeAvailable('en') ? t('admin.locales.en') : t('admin.localeMissing.en') },
])

function dragPane(event: PointerEvent, axis: 'col' | 'row') {
  const grid = (event.currentTarget as HTMLElement).closest('.admin-stage')
  if (typeof HTMLElement === 'undefined' || !(grid instanceof HTMLElement)) {
    return
  }
  const rect = grid.getBoundingClientRect()
  const move = (pointer: PointerEvent) => {
    if (axis === 'col') {
      const next = ((pointer.clientX - rect.left) / rect.width) * 100
      colSize.value = Math.min(75, Math.max(25, next))
      return
    }
    const next = ((pointer.clientY - rect.top) / rect.height) * 100
    rowSize.value = Math.min(78, Math.max(28, next))
  }
  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
}

const frenchEditor = ref<HTMLElement | null>(null)
const englishEditor = ref<HTMLElement | null>(null)
const previewFrScroll = ref<HTMLElement | null>(null)
const previewEnScroll = ref<HTMLElement | null>(null)

function setEditorScroll(locale: ContentLocale, element: unknown) {
  const node = typeof HTMLElement !== 'undefined' && element instanceof HTMLElement ? element : null
  if (locale === 'fr') {
    frenchEditor.value = node
  }
  else {
    englishEditor.value = node
  }
}

useSyncedScroll(computed(() => languageMode.value === 'both' ? [frenchEditor.value, englishEditor.value] : []))
useSyncedScroll(computed(() => languageMode.value === 'both' && viewMode.value !== 'edit' ? [previewFrScroll.value, previewEnScroll.value] : []))

const currentLocale = computed<ContentLocale>(() => path.value.includes('/fr/') ? 'fr' : 'en')
const fileStem = computed(() => {
  if (!isContentCollection(collection.value) || !path.value) {
    return ''
  }
  return fileStemFromPath(collection.value, path.value)
})
const hasAbout = computed(() => /::about\b/i.test(body.value))
const previewSource = computed(() => {
  if (hasAbout.value || collection.value === 'articles' || !documentTitle.value.trim()) {
    return body.value
  }
  return `# ${documentTitle.value.trim()}\n\n${body.value}`
})
const previewDoc = computed(() => ({
  ...form.value,
  title: documentTitle.value,
}))
const canSave = computed(() => Boolean(documentTitle.value.trim()))

const { data, error, refresh, status } = await useFetch('/api/admin/document', {
  lazy: true,
  server: false,
  query: computed(() => ({
    collection: collection.value,
    path: path.value,
  })),
  immediate: path.value.length > 0,
  watch: [path, collection],
})
trackAdminLoading(status)

const { data: localeInfo, status: localeStatus } = await useFetch<{ locales: LocaleEntry[], translationReady?: boolean }>('/api/admin/locales', {
  lazy: true,
  server: false,
  query: computed(() => ({
    collection: collection.value,
    stem: fileStem.value,
  })),
  immediate: isFileStem(fileStem.value),
  watch: [fileStem, collection],
})
trackAdminLoading(localeStatus)
const localePending = computed(() => localeStatus.value === 'pending')
const documentReady = computed(() => {
  const document = data.value
  return Boolean(document && document.path === path.value && document.collection === collection.value)
})
const documentSettled = computed(() => status.value === 'success' || status.value === 'error')

function localeEntry(locale: ContentLocale) {
  return localeInfo.value?.locales.find(item => item.locale === locale)
}

function localeAvailable(locale: ContentLocale) {
  const entry = localeEntry(locale)
  if (!entry) {
    return true
  }
  return entry.exists || entry.hasDraft
}

const isBlankLocale = computed(() => {
  if (documentReady.value || status.value === 'pending' || status.value === 'idle' || localePending.value) {
    return false
  }
  const entry = localeEntry(currentLocale.value)
  return Boolean(error.value && entry && !entry.exists && !entry.hasDraft)
})
const editorLive = computed(() => documentReady.value || isBlankLocale.value)
const shownLocales = computed(() => languageMode.value === 'both' ? [...contentLocales] : [languageMode.value])
const offerTarget = computed<ContentLocale>(() => offerLocale.value ?? currentLocale.value)
const sourceEntry = computed(() => {
  return localeInfo.value?.locales.find(item => item.locale !== offerTarget.value && (item.exists || item.hasDraft)) ?? null
})
const sourceLocale = computed(() => sourceEntry.value?.locale ?? null)
const sourceLabel = computed(() => sourceLocale.value ? t(`admin.locales.${sourceLocale.value}`) : '')
const offerLabel = computed(() => t(`admin.locales.${offerTarget.value}`))

function pathFor(locale: ContentLocale) {
  if (!isContentCollection(collection.value) || !isFileStem(fileStem.value)) {
    return ''
  }
  return pathForLocale(collection.value, fileStem.value, locale)
}

function sourceFor(locale: ContentLocale) {
  return locale === currentLocale.value ? previewSource.value : otherMarkdown.value
}

function pageTitleFor(locale: ContentLocale) {
  if (collection.value !== 'articles') {
    return ''
  }
  const doc = locale === currentLocale.value ? previewDoc.value : otherDoc.value
  return String(doc.title ?? '').trim()
}

const showBlockProposals = computed(() => {
  return languageMode.value === 'both'
    && viewMode.value !== 'preview'
    && blankColumn(sourceFor('fr'), sourceFor('en')) === null
})

async function applyEnglish(markdown: string) {
  if (currentLocale.value === 'en') {
    await applyToCurrent(markdown)
    return
  }
  otherMarkdown.value = markdown
}

function docFor(locale: ContentLocale) {
  return locale === currentLocale.value ? previewDoc.value : otherDoc.value
}

function maybeOffer(locale: ContentLocale) {
  if (manualOpen.value || localeAvailable(locale) || offered.value.includes(locale) || !localeInfo.value) {
    return
  }
  offered.value = [...offered.value, locale]
  offerLocale.value = locale
  translateOpen.value = true
}

function chooseLanguage(mode: 'fr' | 'en' | 'both') {
  if (mode !== 'both' && mode !== currentLocale.value && dirty.value) {
    toast.add({ title: t('admin.switchNeedsClean'), color: 'warning' })
    return
  }
  languageMode.value = mode
  if (mode === 'both' || mode === currentLocale.value) {
    return
  }
  if (!isContentCollection(collection.value) || !isFileStem(fileStem.value)) {
    return
  }
  return navigateTo({
    path: `/admin/${collection.value}/edit`,
    query: { path: pathForLocale(collection.value, fileStem.value, mode) },
  })
}

function captureOther(markdown: string) {
  if (!markdown.trim()) {
    return
  }
  if (otherCaptured.value && otherBaseline.value === markdown) {
    return
  }
  otherBaseline.value = markdown
  otherDocBaseline.value = JSON.stringify(otherDoc.value)
  otherExtrasBaseline.value = otherExtras.value
  otherCaptured.value = true
}
const editorFields = computed(() => {
  if (data.value?.fields) {
    return data.value.fields
  }
  return isContentCollection(collection.value) ? collectionDefinitions[collection.value].fields : undefined
})

function prepareBlank() {
  if (!isContentCollection(collection.value)) {
    return
  }
  const split = splitFrontmatter(collection.value, { lang: currentLocale.value })
  form.value = split.fields
  extrasText.value = JSON.stringify(split.extras, null, 2)
  documentTitle.value = ''
  laterHeading.value = ''
  recordedTitle.value = ''
  body.value = ''
  savedState.value = currentSnapshot()
}

const translateTarget = computed<ContentLocale>(() => currentLocale.value === 'fr' ? 'en' : 'fr')
const translateHint = computed(() => {
  const locale = t(`admin.locales.${translateTarget.value}`)
  if (localeInfo.value?.translationReady === false) {
    return t('admin.manual.openTo', { locale })
  }
  return t('admin.translateTo', { locale })
})

async function translateOther() {
  if (!documentTitle.value.trim() && !body.value.trim()) {
    toast.add({ title: t('admin.manual.empty'), color: 'warning' })
    return
  }
  if (!localeInfo.value?.translationReady) {
    await openManual(translateTarget.value)
    return
  }
  offerLocale.value = translateTarget.value
  if (languageMode.value !== 'both') {
    languageMode.value = 'both'
  }
  await proposeTranslation()
}

function blankDocument(locale: ContentLocale): TranslationDocument {
  if (!isContentCollection(collection.value)) {
    return { title: '', body: '', form: { lang: locale }, extras: '{}' }
  }
  const split = splitFrontmatter(collection.value, { lang: locale })
  return {
    title: '',
    body: '',
    form: split.fields,
    extras: JSON.stringify(split.extras, null, 2),
  }
}

async function readLocale(locale: ContentLocale): Promise<TranslationDocument> {
  if (locale === currentLocale.value) {
    return {
      title: documentTitle.value.trim(),
      body: body.value,
      form: { ...form.value, title: documentTitle.value.trim() },
      extras: extrasText.value || '{}',
    }
  }
  if (otherCaptured.value) {
    const heading = await inspectHeading(otherMarkdown.value)
    const about = /::about\b/i.test(otherMarkdown.value)
    const stored = String(otherDoc.value.title ?? '').trim()
    const title = (about ? heading.later : '') || heading.title || stored
    return {
      title,
      body: heading.title ? heading.rest : otherMarkdown.value,
      form: { ...otherDoc.value, title },
      extras: otherExtras.value || '{}',
    }
  }
  const localePath = pathFor(locale)
  if (!localePath || !isContentCollection(collection.value)) {
    return blankDocument(locale)
  }
  try {
    const document = await $fetch<{
      draft: { frontmatter: Record<string, unknown>, body: string } | null
      published: { frontmatter: Record<string, unknown>, body: string } | null
    }>('/api/admin/document', {
      query: { collection: collection.value, path: localePath },
    })
    const content = document.draft ?? document.published
    const sourceBody = content?.body ?? ''
    const split = splitFrontmatter(collection.value, content?.frontmatter ?? { lang: locale })
    const heading = await inspectHeading(sourceBody)
    const about = /::about\b/i.test(sourceBody)
    const stored = String(split.fields.title ?? '').trim()
    const title = (about ? heading.later : '') || heading.title || stored
    return {
      title,
      body: heading.title ? heading.rest : sourceBody,
      form: { ...split.fields, title },
      extras: JSON.stringify(split.extras, null, 2),
    }
  }
  catch (error: unknown) {
    const status = typeof error === 'object' && error
      ? Number(('statusCode' in error && error.statusCode) || ('status' in error && error.status) || 0)
      : 0
    if (status === 404) {
      return blankDocument(locale)
    }
    throw error
  }
}

async function openManual(target: ContentLocale) {
  if (translating.value || !isContentCollection(collection.value)) {
    return
  }
  const source: ContentLocale = target === currentLocale.value
    ? (target === 'fr' ? 'en' : 'fr')
    : currentLocale.value
  translating.value = true
  try {
    const [sourceDocument, targetDocument] = await Promise.all([
      readLocale(source),
      readLocale(target),
    ])
    manualSourceLocale.value = source
    manualTargetLocale.value = target
    manualSource.value = sourceDocument
    manualTarget.value = targetDocument
    manualOpen.value = true
    translateOpen.value = false
    if (languageMode.value !== 'both') {
      languageMode.value = 'both'
    }
  }
  catch {
    toast.add({ title: t('admin.loadError'), color: 'error' })
  }
  finally {
    translating.value = false
  }
}

async function applyManual(draft: TranslationDocument) {
  manualOpen.value = false
  if (manualTargetLocale.value === currentLocale.value) {
    form.value = { ...draft.form }
    extrasText.value = draft.extras
    documentTitle.value = draft.title
    body.value = draft.body
    editorReset.value += 1
    toast.add({ title: t('admin.translateAllDone'), color: 'neutral' })
    return
  }
  if (languageMode.value !== 'both') {
    languageMode.value = 'both'
  }
  if (!otherCaptured.value) {
    otherBaseline.value = ''
    otherDocBaseline.value = '{}'
    otherExtrasBaseline.value = '{}'
    otherCaptured.value = true
  }
  await nextTick()
  otherProposal.value = {
    title: draft.title,
    body: draft.body,
    form: { ...draft.form },
    extras: draft.extras,
  }
  await nextTick()
  otherReset.value += 1
  toast.add({ title: t('admin.translateAllDone'), color: 'neutral' })
}

async function proposeTranslation() {
  const source = sourceEntry.value
  const target = offerTarget.value
  if (!source || !sourceLocale.value || !isContentCollection(collection.value) || translating.value) {
    return
  }
  translating.value = true
  try {
    const document = await $fetch<{
      draft: { frontmatter: Record<string, unknown>, body: string } | null
      published: { frontmatter: Record<string, unknown>, body: string } | null
    }>('/api/admin/document', {
      query: { collection: collection.value, path: source.path },
    })
    const content = document.draft ?? document.published
    const frontmatter = content?.frontmatter ?? {}
    const sourceBody = content?.body ?? ''
    const title = typeof frontmatter.title === 'string' ? frontmatter.title.trim() : ''
    const about = /::about\b/i.test(sourceBody)
    const text = about || sourceBody.trimStart().startsWith('# ') || !title
      ? sourceBody
      : `# ${title}\n\n${sourceBody}`
    if (!text.trim()) {
      translateOpen.value = false
      return
    }
    const description = typeof frontmatter.description === 'string' ? frontmatter.description.trim() : ''
    const [translated, translatedDescription] = await Promise.all([
      $fetch<{ suggestion: string }>('/api/admin/translate-fragment', {
        method: 'POST',
        body: { text, sourceLocale: source.locale, targetLocale: target },
      }),
      description
        ? $fetch<{ suggestion: string }>('/api/admin/translate-fragment', {
            method: 'POST',
            body: { text: description, sourceLocale: source.locale, targetLocale: target },
          })
        : Promise.resolve(null),
    ])
    if (target === currentLocale.value) {
      const split = splitFrontmatter(collection.value, { ...frontmatter, lang: target })
      form.value = split.fields
      extrasText.value = JSON.stringify(split.extras, null, 2)
      if (translatedDescription?.suggestion.trim()) {
        form.value.description = translatedDescription.suggestion.trim()
      }
      await applyToCurrent(translated.suggestion)
      form.value.title = documentTitle.value
    }
    else {
      otherMarkdown.value = translated.suggestion
    }
    translateOpen.value = false
    toast.add({ title: t('admin.translateAllDone'), color: 'neutral' })
  }
  catch {
    toast.add({ title: t('admin.translateUnavailable'), color: 'error' })
  }
  finally {
    translating.value = false
  }
}

watch(isBlankLocale, (blank) => {
  if (!blank || data.value || loadedPath.value === path.value) {
    return
  }
  prepareBlank()
  maybeOffer(currentLocale.value)
})

watch([languageMode, localeInfo], () => {
  if (!localeInfo.value || languageMode.value !== 'both') {
    return
  }
  for (const locale of contentLocales) {
    maybeOffer(locale)
  }
})

const heading = computed(() => {
  const edited = documentTitle.value.trim()
  if (edited) {
    return edited
  }
  const stored = form.value.title
  if (typeof stored === 'string' && stored.trim()) {
    return stored.trim()
  }
  return path.value.split('/').at(-1) || t('admin.open')
})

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

const otherDirty = computed(() => {
  if (languageMode.value !== 'both' || !otherCaptured.value) {
    return false
  }
  return otherMarkdown.value !== otherBaseline.value
    || otherExtras.value !== otherExtrasBaseline.value
    || JSON.stringify(otherDoc.value) !== otherDocBaseline.value
})
const dirty = computed(() => savedState.value !== '' && (savedState.value !== currentSnapshot() || otherDirty.value))
const historyItems = computed(() => {
  const now = currentSnapshot()
  const items: { label: string, icon: string, onSelect: () => void }[] = []
  if (savedState.value && (now !== savedState.value || otherDirty.value)) {
    items.push({
      label: data.value?.draft ? t('admin.historySaved') : t('admin.historyPublic'),
      icon: 'i-lucide-undo-2',
      onSelect: () => restoreVersion(savedState.value, 'saved'),
    })
  }
  if (draftDiffersFromPublic.value && publicState.value && now !== publicState.value) {
    items.push({
      label: t('admin.historyPublic'),
      icon: 'i-lucide-globe',
      onSelect: () => restoreVersion(publicState.value, 'public'),
    })
  }
  return items.length ? [items] : []
})

function currentSnapshot() {
  return JSON.stringify({
    form: form.value,
    extras: extrasText.value,
    body: body.value,
    title: documentTitle.value,
    later: laterHeading.value,
    recorded: recordedTitle.value,
  })
}

type EditorSnapshot = {
  form: Record<string, unknown>
  extras: string
  body: string
  title: string
  later: string
  recorded: string
}

async function snapshotFromContent(frontmatter: Record<string, unknown>, sourceBody: string): Promise<EditorSnapshot> {
  if (!isContentCollection(collection.value)) {
    throw new Error('collection')
  }
  const split = splitFrontmatter(collection.value, frontmatter)
  const heading = await inspectHeading(sourceBody)
  const aboutDocument = /::about\b/i.test(sourceBody)
  const recorded = String(split.fields.title ?? '').trim()
  const article = collection.value === 'articles'
    ? articleDocument(recorded, sourceBody, heading)
    : null
  return {
    form: split.fields,
    extras: JSON.stringify(split.extras, null, 2),
    recorded,
    title: article?.title || heading.title || (aboutDocument ? heading.later : ''),
    later: aboutDocument || article ? '' : heading.later,
    body: article?.body ?? (aboutDocument ? sourceBody : heading.rest),
  }
}

function applySnapshot(saved: EditorSnapshot) {
  form.value = saved.form
  extrasText.value = saved.extras
  body.value = saved.body
  documentTitle.value = saved.title
  laterHeading.value = saved.later
  recordedTitle.value = saved.recorded
  editorReset.value += 1
}

function restoreOther() {
  if (!otherCaptured.value || !otherBaseline.value.trim()) {
    return
  }
  const unchanged = otherMarkdown.value === otherBaseline.value
    && otherExtras.value === otherExtrasBaseline.value
    && JSON.stringify(otherDoc.value) === otherDocBaseline.value
  if (unchanged) {
    return
  }
  otherMarkdown.value = otherBaseline.value
  otherExtras.value = otherExtrasBaseline.value
  try {
    otherDoc.value = JSON.parse(otherDocBaseline.value) as Record<string, unknown>
  }
  catch {
    otherDoc.value = {}
  }
  otherReset.value += 1
}

function restoreVersion(serialized: string, kind: 'saved' | 'public') {
  if (!serialized || pendingAction.value || !isContentCollection(collection.value)) {
    return
  }
  applySnapshot(JSON.parse(serialized) as EditorSnapshot)
  if (kind === 'saved') {
    restoreOther()
  }
  void nextTick(() => {
    const settled = currentSnapshot()
    if (kind === 'saved') {
      savedState.value = settled
      return
    }
    publicState.value = settled
  })
  toast.add({
    title: t(kind === 'saved' ? 'admin.revertedSaved' : 'admin.revertedPublic'),
    color: 'neutral',
  })
}

watch(path, (next, previous) => {
  if (!previous || next === previous) {
    return
  }
  savedState.value = ''
  publicState.value = ''
  draftDiffersFromPublic.value = false
  otherCaptured.value = false
  otherMarkdown.value = ''
  otherDoc.value = {}
  otherExtras.value = '{}'
  otherBaseline.value = ''
  otherDocBaseline.value = '{}'
  otherExtrasBaseline.value = '{}'
  offerLocale.value = null
  offered.value = []
  manualOpen.value = false
  otherProposal.value = null
  if (data.value?.path === next && data.value.collection === collection.value) {
    return
  }
  form.value = {}
  extrasText.value = '{}'
  body.value = ''
  documentTitle.value = ''
  laterHeading.value = ''
  recordedTitle.value = ''
  loadedPath.value = ''
})

watch(data, async (document) => {
  if (!document || document.path !== path.value || document.collection !== collection.value || !isContentCollection(document.collection)) {
    return
  }
  const openedPath = path.value
  savedState.value = ''
  publicState.value = ''
  loadedPath.value = openedPath
  const source = document.draft ?? document.published
  const sourceBody = source?.body ?? ''
  const loaded = await snapshotFromContent(source?.frontmatter ?? {}, sourceBody)
  const published = document.published
    ? await snapshotFromContent(document.published.frontmatter ?? {}, document.published.body ?? '')
    : null
  if (path.value !== openedPath) {
    return
  }
  const publishedSerialized = published ? JSON.stringify(published) : ''
  draftDiffersFromPublic.value = Boolean(document.draft && publishedSerialized && publishedSerialized !== JSON.stringify(loaded))
  applySnapshot(loaded)
  setTimeout(() => {
    if (path.value !== openedPath) {
      return
    }
    savedState.value = currentSnapshot()
    publicState.value = document.draft ? publishedSerialized : savedState.value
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
  if (!editorLive.value || !isContentCollection(collection.value) || pendingAction.value || !canSave.value) {
    return false
  }
  let extras: Record<string, unknown>
  try {
    extras = readExtras()
  }
  catch {
    toast.add({ title: t('admin.extrasInvalid'), color: 'error' })
    return false
  }

  const title = documentTitle.value.trim()
  const draftBody = collection.value === 'articles'
    ? withoutPageTitle(body.value, title)
    : hasAbout.value
      ? body.value
      : await ensureHeading(body.value, title)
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
    if (otherDirty.value) {
      const locale = currentLocale.value === 'fr' ? 'en' : 'fr'
      const otherPath = pathFor(locale)
      const otherFields = { ...otherDoc.value }
      let otherExtraFields: Record<string, unknown> = {}
      try {
        const parsed = JSON.parse(otherExtras.value || '{}') as unknown
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          otherExtraFields = parsed as Record<string, unknown>
        }
      }
      catch {
        otherExtraFields = {}
      }
      const otherHeading = await inspectHeading(otherMarkdown.value)
      const otherStored = String(otherFields.title ?? '').trim()
      const otherAbout = /::about\b/i.test(otherMarkdown.value)
      const otherArticle = collection.value === 'articles'
        ? articleDocument(otherStored, otherMarkdown.value, otherHeading)
        : null
      const otherTitle = otherArticle?.title || otherHeading.title || (otherAbout ? otherHeading.later : '') || otherStored
      if (!otherTitle) {
        toast.add({ title: t('admin.missingTitle'), color: 'warning' })
      }
      else if (otherPath) {
        const otherBody = collection.value === 'articles'
          ? withoutPageTitle(otherArticle?.body ?? otherMarkdown.value, otherTitle)
          : otherAbout
            ? otherMarkdown.value
            : await ensureHeading(otherHeading.title ? otherHeading.rest : otherMarkdown.value, otherTitle)
        await $fetch('/api/admin/drafts', {
          method: 'PUT',
          body: {
            collection: collection.value,
            path: otherPath,
            frontmatter: {
              ...mergeFrontmatter(collection.value, { ...otherFields, title: otherTitle }, otherExtraFields),
              title: otherTitle,
            },
            body: otherBody,
          },
        })
        otherBaseline.value = otherMarkdown.value
        otherDocBaseline.value = JSON.stringify(otherDoc.value)
        otherExtrasBaseline.value = otherExtras.value
        otherCaptured.value = true
      }
    }
    await refresh()
    toast.add({ title: t('admin.saved'), color: 'success' })
    return true
  }
  catch {
    toast.add({ title: t('admin.saveError'), color: 'error' })
    return false
  }
  finally {
    pendingAction.value = ''
  }
}

async function openOnSite() {
  if (pendingAction.value) {
    return
  }
  if (dirty.value && !canSave.value) {
    toast.add({ title: t('admin.missingTitle'), color: 'warning' })
    return
  }
  if (dirty.value) {
    const saved = await save()
    if (!saved) {
      return
    }
  }
  const target = isContentCollection(collection.value)
    ? publicContentPath({
        collection: collection.value,
        path: path.value,
        locale: currentLocale.value,
        slug: String(form.value.slug ?? ''),
      })
    : null
  if (!target) {
    return
  }
  pendingAction.value = 'open'
  try {
    await $fetch('/api/preview', { method: 'POST', body: { enabled: true } })
    window.open(target, '_blank', 'noopener')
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

async function publish() {
  if (!documentReady.value || !data.value?.draft || dirty.value || pendingAction.value) {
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

<style scoped>
.is-relative,
.admin-source {
  position: relative;
}

.admin-stage {
  position: relative;
  display: grid;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
}

.admin-stage > .admin-col {
  width: auto;
  height: auto;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.admin-col-scroll.is-proposal-root {
  position: relative;
}

@media (max-width: 63.99rem) {
  .admin-stage.has-preview.has-editor:not(.is-both) {
    grid-template-rows: minmax(0, 1.4fr) minmax(10rem, 0.7fr);
  }

  .admin-stage.is-split > .admin-col + .admin-col {
    border-top: 1px solid var(--admin-line);
  }

  .admin-stage.is-split > .admin-col.is-preview-fr,
  .admin-stage.is-split > .admin-col.is-preview-en {
    border-top: 0.75rem solid var(--ui-bg-accented);
  }
}

@media (min-width: 64rem) {
  .admin-stage.is-split {
    grid-template-columns: var(--admin-col, 50%) minmax(0, 1fr);
  }

  .admin-stage.is-both.has-preview.has-editor {
    grid-template-rows: minmax(0, var(--admin-row, 62%)) minmax(0, 1fr);
  }

  .admin-stage.is-both .is-fr,
  .admin-stage.is-both .is-preview-fr {
    grid-column: 1;
  }

  .admin-stage.is-both .is-en,
  .admin-stage.is-both .is-preview-en {
    grid-column: 2;
  }

  .admin-stage.is-both .is-fr,
  .admin-stage.is-both .is-en {
    grid-row: 1;
  }

  .admin-stage.is-both.has-preview.has-editor .is-preview-fr,
  .admin-stage.is-both.has-preview.has-editor .is-preview-en {
    grid-row: 2;
  }

  .admin-stage.is-split .admin-panes-v,
  .admin-stage.is-both.has-preview.has-editor .admin-panes-h {
    display: block;
  }
}

.admin-panes-v,
.admin-panes-h {
  display: none;
  position: absolute;
  z-index: 8;
  grid-column: 1 / -1;
  grid-row: 1 / -1;
  background: var(--admin-line);
}

.admin-panes-v {
  top: 0;
  bottom: 0;
  left: var(--admin-col, 50%);
  width: 1px;
  transform: translateX(-0.5px);
  cursor: col-resize;
}

.admin-panes-h {
  right: 0;
  left: 0;
  top: var(--admin-row, 62%);
  height: 0.75rem;
  transform: translateY(-50%);
  background: var(--ui-bg-accented);
  cursor: row-resize;
}

.admin-panes-h::before {
  content: "";
  position: absolute;
  inset-inline: 0;
  inset-block: -5px;
}

.admin-panes-v::before {
  content: "";
  position: absolute;
  inset-block: 0;
  inset-inline: -5px;
}

.admin-segment-item.is-missing:not(.is-active) {
  color: var(--admin-muted);
}

.admin-lang {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1;
}

.admin-dirty {
  width: 0.5rem;
  height: 0.5rem;
  flex-shrink: 0;
  border-radius: 999px;
  background: transparent;
}

.admin-dirty.is-on {
  background: var(--ui-warning);
}

.admin-offer {
  position: absolute;
  z-index: 15;
  right: 0.75rem;
  bottom: 0.75rem;
  display: flex;
  max-width: calc(100% - 1.5rem);
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.25rem 0.25rem 0.75rem;
  border: 1px solid var(--admin-line);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ui-bg) 84%, transparent);
  box-shadow: 0 8px 24px color-mix(in srgb, #000 12%, transparent);
  backdrop-filter: blur(10px);
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--admin-muted);
}
</style>

<template>
  <AdminDocumentFields
    v-model:title="documentTitle"
    v-model:body="body"
    v-model:form="form"
    v-model:extras="extrasText"
    :has-about="hasAbout"
    :later-heading="laterHeading"
    :recorded-title="recordedTitle"
    :fields="fields"
    :hide-editor="hideEditor"
    :locale="contentLocale"
    :reset-key="resetKey"
  />
</template>

<script setup lang="ts">
import type { ContentField } from '~~/shared/admin/collections'
import { isContentCollection } from '~~/shared/admin/collections'
import { splitFrontmatter } from '~~/shared/admin/document'
import { localeFromContentPath } from '~~/shared/admin/articles'
import { articleDocument, inspectHeading } from '~~/shared/admin/heading'

const props = defineProps<{
  collection: string
  path: string
  fields?: ContentField[]
  hideEditor?: boolean
  resetKey?: number
}>()

const markdown = defineModel<string>('markdown', { default: '' })
const doc = defineModel<Record<string, unknown>>('doc', { default: () => ({}) })
const extrasText = defineModel<string>('extras', { default: '{}' })
const proposal = defineModel<{
  title: string
  body: string
  form: Record<string, unknown>
  extras: string
} | null>('proposal', { default: null })
const ignoreRemote = ref(false)
const emit = defineEmits<{
  loaded: [markdown: string]
}>()
const documentTitle = ref('')
const laterHeading = ref('')
const recordedTitle = ref('')
const body = ref('')
const form = ref<Record<string, unknown>>({})
const applying = ref(false)
const hasAbout = computed(() => /::about\b/i.test(body.value))
const contentLocale = computed(() => localeFromContentPath(props.path))

const { data } = await useFetch('/api/admin/document', {
  query: computed(() => ({
    collection: props.collection,
    path: props.path,
  })),
  immediate: props.path.length > 0,
  watch: [() => props.path, () => props.collection],
})

function composed() {
  const title = documentTitle.value.trim()
  if (!title || props.collection === 'articles' || /::about\b/i.test(body.value)) {
    return body.value
  }
  if (body.value.trimStart().startsWith('# ')) {
    return body.value
  }
  return `# ${title}\n\n${body.value}`
}

watch(() => props.path, () => {
  ignoreRemote.value = false
})

watch(proposal, (value) => {
  if (!value) {
    return
  }
  ignoreRemote.value = true
  applying.value = true
  form.value = { ...value.form }
  extrasText.value = value.extras
  recordedTitle.value = value.title
  documentTitle.value = value.title
  laterHeading.value = ''
  body.value = value.body
  markdown.value = composed()
  doc.value = { ...form.value, title: value.title }
  applying.value = false
  proposal.value = null
})

watch(data, async (document) => {
  if (ignoreRemote.value || !document || !isContentCollection(document.collection)) {
    return
  }
  const source = document.draft ?? document.published
  const sourceBody = source?.body ?? ''
  const split = splitFrontmatter(document.collection, source?.frontmatter ?? {})
  const heading = await inspectHeading(sourceBody)
  if (ignoreRemote.value) {
    return
  }
  const aboutDocument = /::about\b/i.test(sourceBody)
  const recorded = String(split.fields.title ?? '').trim()
  const article = document.collection === 'articles'
    ? articleDocument(recorded, sourceBody, heading)
    : null
  applying.value = true
  form.value = split.fields
  extrasText.value = JSON.stringify(split.extras, null, 2)
  recordedTitle.value = recorded
  documentTitle.value = article?.title || heading.title || (aboutDocument ? heading.later : '')
  laterHeading.value = aboutDocument || article ? '' : heading.later
  body.value = article?.body ?? (aboutDocument ? sourceBody : heading.rest)
  markdown.value = composed()
  doc.value = { ...form.value, title: documentTitle.value }
  applying.value = false
  emit('loaded', markdown.value)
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

watch([form, documentTitle], () => {
  if (applying.value) {
    return
  }
  doc.value = { ...form.value, title: documentTitle.value }
}, { deep: true })

watch([documentTitle, body], () => {
  if (applying.value) {
    return
  }
  const next = composed()
  if (next !== markdown.value) {
    markdown.value = next
  }
})

watch(markdown, async (value) => {
  if (applying.value || value === composed()) {
    return
  }
  if (!value.trim() && (documentTitle.value.trim() || body.value.trim())) {
    return
  }
  applying.value = true
  const heading = await inspectHeading(value)
  documentTitle.value = heading.title || documentTitle.value
  body.value = heading.title ? heading.rest : value
  const next = composed()
  if (next !== value) {
    markdown.value = next
  }
  applying.value = false
})
</script>

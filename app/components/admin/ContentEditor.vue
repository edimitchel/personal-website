<template>
  <ClientOnly>
    <UEditor
      v-model="model"
      content-type="markdown"
      :mention="false"
      :extensions="[AboutBlock]"
      :handlers="handlers"
      :placeholder="$t('admin.editorPlaceholder')"
      :ui="{
        root: 'flex w-full min-w-0 flex-col',
        base: 'px-[var(--admin-pad)] pt-4 pb-24 sm:px-[var(--admin-pad)]',
      }"
    >
      <template #default="{ editor }">
        <span hidden>{{ bind(editor) }}</span>
        <UEditorToolbar
          :editor="editor"
          :items="toolbar"
          class="admin-editor-toolbar"
        />
        <UEditorToolbar
          :editor="editor"
          :items="bubble"
          layout="bubble"
        />
        <UEditorSuggestionMenu
          :editor="editor"
          :items="suggestions"
        />
        <UEditorDragHandle
          :editor="editor"
          icon="i-lucide-grip-vertical"
        />
      </template>
    </UEditor>
    <template #fallback>
      <USkeleton class="h-96 w-full" />
    </template>
  </ClientOnly>
</template>

<script setup lang="ts">
import type { EditorCustomHandlers, EditorSuggestionMenuItem, EditorToolbarItem } from '@nuxt/ui'
import type { Editor } from '@tiptap/vue-3'
import { history } from '@tiptap/pm/history'
import { mediaAlt } from '~~/shared/admin/media'
import { AboutBlock } from '~/editor/about-block'
import { writeAboutBlock, type AboutContent } from '~~/shared/admin/about-document'

const props = defineProps<{
  resetKey?: number
}>()

const model = defineModel<string>({ required: true })
const form = defineModel<Record<string, unknown>>('form', { required: true })
const tiptap = shallowRef<Editor | null>(null)
const draft = reactive({ form: form.value })

watch(form, (value) => {
  draft.form = value
})

function bind(editor: Editor) {
  ;(editor.storage as { adminDraft?: { form: Record<string, unknown> } }).adminDraft = draft
  if (tiptap.value !== editor) {
    tiptap.value = editor
    installExternalContent(editor)
  }
  return ''
}

function installExternalContent(editor: Editor) {
  const storage = editor.storage as { externalContent?: boolean }
  if (storage.externalContent) {
    return
  }
  storage.externalContent = true
  const markdownEditor = editor as Editor & { markdown?: { parse: (markdown: string) => object } }
  editor.commands.setContent = (content, options = {}) => {
    return editor.chain().command(({ tr }) => {
      tr.setMeta('addToHistory', false)
      if (options.emitUpdate === false) {
        tr.setMeta('preventUpdate', true)
      }
      let fragment: unknown = content
      if (typeof content === 'string' && options.contentType === 'markdown' && markdownEditor.markdown) {
        const node = markdownEditor.schema.nodeFromJSON(markdownEditor.markdown.parse(content))
        fragment = node.content.size > 0 ? node.content : markdownEditor.schema.nodes.paragraph?.create()
        if (content.trim() && node.textContent.trim() === '') {
          return false
        }
      }
      if (fragment) {
        tr.replaceWith(0, tr.doc.content.size, fragment as never)
      }
      return true
    }).run()
  }
}

function clearHistory(editor: Editor) {
  const extension = editor.extensionManager.extensions.find(item => item.name === 'undoRedo')
  editor.unregisterPlugin('history')
  editor.registerPlugin(history({
    depth: extension?.options?.depth ?? 100,
    newGroupDelay: extension?.options?.newGroupDelay ?? 500,
  }))
}

watch(() => props.resetKey, () => {
  const editor = tiptap.value
  if (!editor || !props.resetKey) {
    return
  }
  editor.commands.setContent(model.value, { contentType: 'markdown', emitUpdate: true })
  clearHistory(editor)
})
const { t } = useI18n()
const { pick } = useMediaLibrary()

const emptyAbout: AboutContent = {
  name: '',
  title: '',
  description: '',
  skillsTitle: '',
  stackTitle: '',
  passionsTitle: '',
  enterpriseTitle: '',
  experiencesTitle: '',
  skills: [],
  stack: [],
  passions: [],
  missionTitle: '',
  mission: '',
  visionTitle: '',
  vision: '',
  servicesTitle: '',
  services: [],
}

const handlers = {
  undo: {
    canExecute: (editor: Editor) => editor.can().undo(),
    execute: (editor: Editor) => editor.chain().focus().undo(),
    isActive: () => false,
  },
  redo: {
    canExecute: (editor: Editor) => editor.can().redo(),
    execute: (editor: Editor) => editor.chain().focus().redo(),
    isActive: () => false,
  },
  image: {
    canExecute: (editor: Editor) => editor.can().setImage({ src: '' }),
    execute: (editor: Editor) => {
      void pick().then((src) => {
        if (!src || editor.isDestroyed) {
          return
        }
        editor.chain().focus().setImage({ src, alt: mediaAlt(src) }).run()
      })
      return true
    },
    isActive: (editor: Editor) => editor.isActive('image'),
  },
  aboutBlock: {
    canExecute: () => true,
    execute: (editor: Editor) => {
      return editor.chain().focus().insertContent({
        type: 'aboutBlock',
        attrs: { raw: writeAboutBlock(emptyAbout) },
      }).run()
    },
    isActive: (editor: Editor) => editor.isActive('aboutBlock'),
  },
} satisfies EditorCustomHandlers

const toolbar = computed(() => [[
  { kind: 'undo' as const, icon: 'i-lucide-undo', tooltip: { text: t('admin.toolbar.undo') } },
  { kind: 'redo' as const, icon: 'i-lucide-redo', tooltip: { text: t('admin.toolbar.redo') } },
], [
  { kind: 'heading' as const, level: 2 as const, icon: 'i-lucide-heading-2', tooltip: { text: t('admin.toolbar.h2') } },
  { kind: 'heading' as const, level: 3 as const, icon: 'i-lucide-heading-3', tooltip: { text: t('admin.toolbar.h3') } },
  { kind: 'bulletList' as const, icon: 'i-lucide-list', tooltip: { text: t('admin.toolbar.bullet') } },
  { kind: 'orderedList' as const, icon: 'i-lucide-list-ordered', tooltip: { text: t('admin.toolbar.ordered') } },
  { kind: 'blockquote' as const, icon: 'i-lucide-text-quote', tooltip: { text: t('admin.toolbar.quote') } },
  { kind: 'codeBlock' as const, icon: 'i-lucide-square-code', tooltip: { text: t('admin.toolbar.codeBlock') } },
], [
  { kind: 'mark' as const, mark: 'bold' as const, icon: 'i-lucide-bold', tooltip: { text: t('admin.toolbar.bold') } },
  { kind: 'mark' as const, mark: 'italic' as const, icon: 'i-lucide-italic', tooltip: { text: t('admin.toolbar.italic') } },
  { kind: 'mark' as const, mark: 'strike' as const, icon: 'i-lucide-strikethrough', tooltip: { text: t('admin.toolbar.strike') } },
  { kind: 'mark' as const, mark: 'code' as const, icon: 'i-lucide-code', tooltip: { text: t('admin.toolbar.code') } },
], [
  { kind: 'image' as const, icon: 'i-lucide-image', tooltip: { text: t('admin.toolbar.image') } },
]] satisfies EditorToolbarItem<typeof handlers>[][])

const bubble = [[
  { kind: 'mark', mark: 'bold', icon: 'i-lucide-bold' },
  { kind: 'mark', mark: 'italic', icon: 'i-lucide-italic' },
  { kind: 'mark', mark: 'strike', icon: 'i-lucide-strikethrough' },
  { kind: 'mark', mark: 'code', icon: 'i-lucide-code' },
]] satisfies EditorToolbarItem<typeof handlers>[][]

const suggestions = computed(() => [[
  { type: 'label' as const, label: t('admin.blocks') },
  { kind: 'paragraph' as const, label: t('admin.blocksParagraph'), icon: 'i-lucide-type' },
  { kind: 'heading' as const, level: 2 as const, label: t('admin.blocksHeading'), icon: 'i-lucide-heading-2' },
  { kind: 'bulletList' as const, label: t('admin.blocksList'), icon: 'i-lucide-list' },
  { kind: 'orderedList' as const, label: t('admin.blocksOrdered'), icon: 'i-lucide-list-ordered' },
  { kind: 'blockquote' as const, label: t('admin.blocksQuote'), icon: 'i-lucide-text-quote' },
  { kind: 'codeBlock' as const, label: t('admin.blocksCode'), icon: 'i-lucide-square-code' },
  { kind: 'horizontalRule' as const, label: t('admin.blocksRule'), icon: 'i-lucide-minus' },
  { kind: 'aboutBlock' as const, label: t('admin.about.block'), icon: 'i-lucide-user' },
]] satisfies EditorSuggestionMenuItem<typeof handlers>[][])
</script>

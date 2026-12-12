<template>
  <div class="admin-proposals">
    <div
      v-for="mark in marks"
      :key="mark.key"
      class="admin-proposal"
      :style="{ top: `${mark.top}px` }"
    >
      <UButton
        size="xs"
        color="neutral"
        variant="soft"
        :icon="mark.complex ? 'i-lucide-list' : 'i-lucide-languages'"
        :label="mark.complex ? $t('admin.proposeComplex') : $t('admin.proposeHere')"
        :loading="pending === mark.index"
        @click="openGap(mark.index)"
      />
    </div>

    <UModal
      v-model:open="modalOpen"
      :title="$t('admin.diff.suggest')"
      :description="assisted ? (modalGap?.type === 'conflict' ? $t('admin.diff.conflict') : undefined) : $t('admin.manual.segmentHint')"
    >
      <template #body>
        <UCheckbox
          v-if="modalGap?.type === 'conflict'"
          v-model="replaceTarget"
          :label="$t('admin.diff.replaceBlock')"
          class="mb-3"
        />
        <div class="flex flex-col gap-3">
          <section
            v-for="piece in pieces"
            :key="piece.id"
            class="rounded-md border border-[var(--admin-line)] p-3"
          >
            <p class="text-xs text-[var(--admin-muted)]">
              {{ piece.label }}
            </p>
            <p class="mt-1 text-sm">
              {{ piece.source }}
            </p>
            <p class="mt-2 text-xs text-[var(--admin-muted)]">
              {{ piece.current || $t('admin.diff.absent') }}
            </p>
            <UTextarea
              v-model="piece.suggestion"
              :rows="2"
              autoresize
              size="sm"
              class="mt-2 w-full"
              :placeholder="$t('admin.diff.suggestion')"
            />
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              class="mt-2"
              :label="$t('admin.manual.useSource')"
              @click="piece.suggestion = piece.source"
            />
            <USelect
              v-model="piece.choice"
              :items="choiceItems"
              size="sm"
              class="mt-2 w-full"
            />
          </section>
        </div>
      </template>
      <template #footer>
        <UButton
          v-if="assisted"
          color="neutral"
          variant="outline"
          :label="$t('admin.diff.suggest')"
          :loading="suggesting"
          @click="suggestPieces"
        />
        <UButton
          :label="$t('admin.diff.apply')"
          :disabled="modalGap?.type === 'conflict' && !replaceTarget"
          @click="applyModal"
        />
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import {
  alignDocuments,
  applyFragments,
  defaultChoice,
  fragmentsOf,
  insertTranslated,
  replaceBlock,
  type Fragment,
  type Gap,
} from '~~/shared/admin/blocks'

const props = defineProps<{
  french: string
  english: string
  anchor: HTMLElement | null
  assisted?: boolean
}>()

const emit = defineEmits<{
  'update:english': [value: string]
}>()

const { t } = useI18n()
const toast = useToast()
const gaps = computed(() => alignDocuments(props.french, props.english))
const marks = ref<{ key: string, index: number, top: number, complex: boolean }[]>([])
const pending = ref(-1)
const suggesting = ref(false)
const modalOpen = ref(false)
const modalGap = ref<Gap | null>(null)
const modalIndex = ref(-1)
const replaceTarget = ref(false)
const pieces = ref<Array<Fragment & { current: string, suggestion: string, choice: 'suggest' | 'keep' | 'skip' }>>([])

const choiceItems = computed(() => [
  { label: t('admin.diff.use'), value: 'suggest' },
  { label: t('admin.diff.keep'), value: 'keep' },
  { label: t('admin.diff.skip'), value: 'skip' },
])

function gapKey(gap: Gap, index: number) {
  const left = 'left' in gap ? gap.left.id : ''
  const right = 'right' in gap ? gap.right.id : ''
  return `${gap.type}-${left}-${right}-${index}`
}

function isHtmlElement(node: Element): node is HTMLElement {
  return typeof HTMLElement !== 'undefined' && node instanceof HTMLElement
}

function contentTop(root: HTMLElement, element: HTMLElement) {
  const rootRect = root.getBoundingClientRect()
  const rect = element.getBoundingClientRect()
  return rect.top - rootRect.top + root.scrollTop
}

function place() {
  const root = props.anchor
  if (!root) {
    marks.value = []
    return
  }
  const prose = root.querySelector('.ProseMirror')
  const nodes = prose
    ? [...prose.children].filter(isHtmlElement)
    : []
  const title = root.querySelector<HTMLElement>('.admin-doc-title')
  let nodeIndex = 0
  const next: { key: string, index: number, top: number, complex: boolean }[] = []
  gaps.value.forEach((gap, index) => {
    if (gap.type === 'extra') {
      return
    }
    const level = gap.left.kind === 'heading' ? (/^(#+)/.exec(gap.left.raw.trim())?.[1]?.length ?? 0) : 0
    let element: HTMLElement | null = null
    if (level === 1 && title) {
      element = title
    }
    else {
      const needle = gap.left.raw.replace(/[#>*`_~[\](){}|:-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
      const from = nodes.slice(nodeIndex)
      const found = needle.length >= 12
        ? from.findIndex(node => (node.textContent ?? '').replace(/\s+/g, ' ').includes(needle.slice(0, 24)))
        : 0
      element = (found >= 0 ? from[found] : nodes[nodeIndex]) ?? null
      nodeIndex += Math.max(found, 0) + 1
    }
    if (!element || gap.type === 'pair') {
      return
    }
    next.push({
      key: gapKey(gap, index),
      index,
      top: contentTop(root, element),
      complex: complex(gap),
    })
  })
  marks.value = next
}

watch([() => props.anchor, () => props.french, () => props.english], () => {
  void nextTick(place)
}, { flush: 'post' })

watch(() => props.anchor, (element, _, onCleanup) => {
  if (!element || typeof ResizeObserver === 'undefined') {
    return
  }
  const observer = new ResizeObserver(() => place())
  observer.observe(element)
  const prose = element.querySelector('.ProseMirror')
  if (prose) {
    observer.observe(prose)
  }
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })

function openGap(index: number) {
  const gap = gaps.value[index]
  if (gap && gap.type !== 'extra') {
    void open(gap, index)
  }
}

function complex(gap: Gap) {
  if (gap.type === 'conflict' || gap.type === 'extra') {
    return gap.type === 'conflict'
  }
  const block = gap.left
  return block.kind !== 'heading' && block.kind !== 'paragraph' && block.kind !== 'rule'
}

function humanText(raw: string) {
  const heading = /^(#{1,6}\s+)([\s\S]+)$/.exec(raw.trim())
  return heading?.[2]?.trim() || raw.trim()
}

function withSuggestion(raw: string, suggestion: string) {
  const heading = /^(#{1,6}\s+)/.exec(raw)
  if (heading?.[1]) {
    return `${heading[1]}${suggestion.trim()}\n`
  }
  return `${suggestion.trim()}\n`
}

async function translate(text: string) {
  const result = await $fetch<{ suggestion: string }>('/api/admin/translate-fragment', {
    method: 'POST',
    body: { text, sourceLocale: 'fr', targetLocale: 'en' },
  })
  return result.suggestion
}

function previousRight(index: number) {
  for (let cursor = index - 1; cursor >= 0; cursor--) {
    const gap = gaps.value[cursor]
    if (gap && 'right' in gap) {
      return gap.right.id
    }
  }
  return null
}

function commit(next: string) {
  emit('update:english', next)
}

function openForm(gap: Gap, index: number) {
  if (gap.type === 'extra') {
    return
  }
  const current = gap.type === 'insert' ? [] : fragmentsOf(gap.right.raw)
  pieces.value = fragmentsOf(gap.left.raw).map((fragment, fragmentIndex) => ({
    ...fragment,
    current: current[fragmentIndex]?.source ?? '',
    suggestion: '',
    choice: gap.type === 'conflict' ? 'keep' : defaultChoice(fragment),
  }))
  modalGap.value = gap
  modalIndex.value = index
  replaceTarget.value = false
  modalOpen.value = true
}

async function open(gap: Gap, index: number) {
  if (gap.type === 'extra') {
    return
  }
  if (!complex(gap) && props.assisted) {
    pending.value = index
    try {
      const suggestion = await translate(humanText(gap.left.raw))
      const raw = withSuggestion(gap.left.raw, suggestion)
      commit(gap.type === 'insert'
        ? insertTranslated(props.english, previousRight(index), raw, gap.left.slot)
        : replaceBlock(props.english, gap.right.id, raw))
    }
    catch {
      toast.add({ title: t('admin.translateUnavailable'), color: 'error' })
      openForm(gap, index)
    }
    finally {
      pending.value = -1
    }
    return
  }
  openForm(gap, index)
}

async function suggestPieces() {
  suggesting.value = true
  try {
    await Promise.all(pieces.value.map(async (piece) => {
      if (piece.choice === 'skip') {
        return
      }
      piece.suggestion = await translate(piece.source)
    }))
  }
  catch {
    toast.add({ title: t('admin.translateUnavailable'), color: 'error' })
  }
  finally {
    suggesting.value = false
  }
}

function applyModal() {
  const gap = modalGap.value
  if (!gap || gap.type === 'extra') {
    modalOpen.value = false
    return
  }
  const edits = pieces.value.flatMap((piece) => {
    if (piece.choice === 'skip' || (piece.choice === 'keep' && !piece.current)) {
      return []
    }
    const text = piece.choice === 'suggest' ? piece.suggestion.trim() : piece.current
    if (!text) {
      return []
    }
    return [{ start: piece.start, end: piece.end, text }]
  })
  const raw = applyFragments(gap.left.raw, edits)
  if (gap.type === 'insert') {
    commit(insertTranslated(props.english, previousRight(modalIndex.value), raw, gap.left.slot))
  }
  else if (gap.type === 'conflict') {
    if (replaceTarget.value) {
      commit(replaceBlock(props.english, gap.right.id, raw))
    }
  }
  else {
    commit(replaceBlock(props.english, gap.right.id, raw))
  }
  modalOpen.value = false
}
</script>

<style scoped>
.admin-proposals {
  display: contents;
}

.admin-proposal {
  position: absolute;
  z-index: 6;
  right: 0.75rem;
  pointer-events: auto;
}
</style>

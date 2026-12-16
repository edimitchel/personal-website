<template>
  <USlideover
    v-model:open="open"
    :title="$t('admin.media.title')"
    :description="$t('admin.media.description')"
    :ui="{ content: 'max-w-3xl' }"
  >
    <template #body>
      <div class="flex flex-col gap-4">
        <div class="flex flex-wrap items-center gap-2">
          <UFileUpload
            :key="uploadKey"
            variant="button"
            size="xs"
            color="neutral"
            accept="image/*"
            icon="i-lucide-cloud-upload"
            :label="uploading ? $t('admin.uploading') : $t('admin.media.upload')"
            :disabled="uploading"
            @update:model-value="onFile"
          />
          <UButton
            v-for="item in filters"
            :key="item.value"
            size="xs"
            color="neutral"
            :variant="source === item.value ? 'solid' : 'ghost'"
            :label="item.label"
            @click="source = item.value"
          />
        </div>
        <UInput
          v-model="query"
          icon="i-lucide-search"
          size="sm"
          color="neutral"
          variant="subtle"
          :placeholder="$t('admin.media.search')"
        />
        <UAlert
          v-if="status === 'error'"
          color="error"
          variant="subtle"
          icon="i-lucide-image-off"
          :title="$t('admin.media.loadError')"
        />
        <div
          v-else-if="status === 'pending' && !data"
          class="grid grid-cols-3 gap-2"
        >
          <USkeleton
            v-for="index in 6"
            :key="index"
            class="aspect-video w-full"
          />
        </div>
        <p
          v-else-if="!shown.length"
          class="text-sm text-[var(--admin-muted)]"
        >
          {{ source === 'uploaded' ? $t('admin.media.emptyUploaded') : $t('admin.media.empty') }}
        </p>
        <template v-else>
          <section
            v-for="group in shown"
            :key="group.source"
            class="flex flex-col gap-2"
          >
            <h2 class="text-xs font-medium text-[var(--admin-muted)]">
              {{ group.label }}
              <span class="tabular-nums">{{ group.items.length }}</span>
            </h2>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="item in group.items"
                :key="item.src"
                type="button"
                class="min-w-0 overflow-hidden rounded-md border border-[var(--admin-line)] text-left"
                :class="item.src === current ? 'ring-2 ring-[var(--admin-text)]' : ''"
                :aria-label="item.name"
                :aria-pressed="item.src === current"
                @click="finish(item.src)"
              >
                <img
                  :src="item.src"
                  alt=""
                  loading="lazy"
                  class="aspect-video w-full bg-[var(--ui-bg-accented)] object-contain"
                >
                <span class="block truncate px-1.5 py-1 text-xs">{{ item.name }}</span>
              </button>
            </div>
          </section>
        </template>
        <figure
          v-if="outside"
          class="flex items-center gap-3"
        >
          <img
            :src="outside"
            alt=""
            class="size-16 rounded-md bg-[var(--ui-bg-accented)] object-contain"
          >
          <figcaption class="min-w-0 text-xs text-[var(--admin-muted)]">
            <span class="block">{{ $t('admin.media.current') }}</span>
            <span class="block truncate">{{ current }}</span>
          </figcaption>
        </figure>
      </div>
    </template>
  </USlideover>
</template>

<script setup lang="ts">
import type { MediaItem } from '~~/shared/admin/media'
import { mediaPreview } from '~~/shared/admin/media'

type Catalog = {
  local: MediaItem[]
  uploaded: MediaItem[]
}

const { t } = useI18n()
const toast = useToast()
const { open, current, finish } = useMediaLibrary()
const query = ref('')
const source = ref<'all' | 'local' | 'uploaded'>('all')
const uploading = ref(false)
const uploadKey = ref(0)

const { data, status, refresh } = useFetch<Catalog>('/api/admin/media', {
  immediate: false,
  server: false,
})

watch(open, (value, previous) => {
  if (value) {
    query.value = ''
    source.value = 'all'
    void refresh()
    return
  }
  if (previous) {
    finish(null)
  }
})

const filters = computed(() => [
  { value: 'all' as const, label: t('admin.media.all') },
  { value: 'local' as const, label: t('admin.media.local') },
  { value: 'uploaded' as const, label: t('admin.media.uploaded') },
])

function matches(item: MediaItem) {
  const needle = query.value.trim().toLowerCase()
  if (!needle) {
    return true
  }
  return item.name.toLowerCase().includes(needle) || item.src.toLowerCase().includes(needle)
}

const shown = computed(() => {
  const catalog = data.value
  if (!catalog) {
    return []
  }
  const groups = [
    source.value === 'uploaded' ? null : { source: 'local', label: t('admin.media.local'), items: catalog.local.filter(matches) },
    source.value === 'local' ? null : { source: 'uploaded', label: t('admin.media.uploaded'), items: catalog.uploaded.filter(matches) },
  ]
  return groups.filter(group => group && group.items.length > 0) as { source: string, label: string, items: MediaItem[] }[]
})

const outside = computed(() => {
  const preview = mediaPreview(current.value)
  if (!preview) {
    return ''
  }
  const catalog = data.value
  const known = catalog?.local.some(item => item.src === preview) || catalog?.uploaded.some(item => item.src === preview)
  return known ? '' : preview
})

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
    await refresh()
    finish(result.path)
  }
  catch {
    toast.add({ title: t('admin.uploadError'), color: 'error' })
    uploadKey.value += 1
  }
  finally {
    uploading.value = false
  }
}
</script>

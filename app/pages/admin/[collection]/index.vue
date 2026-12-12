<template>
  <UDashboardPanel :ui="{ root: 'min-h-0 flex-1', body: 'gap-0 overflow-y-auto p-0 sm:gap-0 sm:p-0' }">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :ui="{ root: 'px-6 sm:px-6', right: 'gap-2' }"
      >
        <template #title>
          <AdminBreadcrumb />
        </template>
        <template #right>
          <UButton
            icon="i-lucide-plus"
            size="sm"
            :label="$t('admin.newDraft')"
            @click="openCreate"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="admin-page">
        <div class="admin-row">
          <UInput
            v-model="query"
            icon="i-lucide-search"
            size="sm"
            :placeholder="$t('admin.search')"
            class="w-full sm:max-w-xs"
          />
          <UTabs
            v-model="state"
            :content="false"
            variant="link"
            color="neutral"
            size="sm"
            :items="filters"
            :ui="{ root: 'w-auto gap-0', list: 'w-auto p-0' }"
          />
        </div>

        <UAlert
          v-if="error && !listReady"
          color="error"
          variant="subtle"
          :title="$t('admin.loadError')"
        />
        <div
          v-else-if="!listReady"
          class="admin-list"
          aria-busy="true"
          :aria-label="$t('admin.loading')"
        >
          <div
            v-for="index in 6"
            :key="index"
            class="admin-list-row is-placeholder"
          >
            <USkeleton class="h-[3.25rem] w-[6.5rem] shrink-0 rounded-md" />
            <span class="min-w-0 flex-1">
              <USkeleton class="mb-1 h-4 w-2/5" />
              <USkeleton class="h-3 w-3/5" />
            </span>
          </div>
        </div>
        <p
          v-else-if="!filtered.length"
          class="text-sm text-[var(--admin-muted)]"
        >
          {{ $t(query || state !== 'all' ? 'admin.emptySearch' : 'admin.empty') }}
        </p>
        <ul
          v-else
          class="admin-list"
        >
          <li
            v-for="entry in filtered"
            :key="entry.stem"
          >
            <NuxtLink
              :to="editLink(shown(entry).path)"
              class="admin-list-row"
              :class="{ 'is-incomplete': missing(entry) }"
            >
              <span class="admin-list-thumb">
                <img
                  v-if="entry.image && !hiddenImages[entry.stem]"
                  :src="entry.image"
                  alt=""
                  @error="hideImage(entry.stem)"
                >
                <UIcon
                  v-else
                  name="i-lucide-file-text"
                  class="size-4"
                />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium">
                  {{ shown(entry).title }}
                </span>
                <span class="block truncate text-xs text-[var(--admin-muted)]">
                  {{ shown(entry).description || entry.stem }}
                </span>
              </span>
              <span class="flex shrink-0 flex-wrap items-center justify-end gap-1">
                <UBadge
                  v-for="item in entry.locales"
                  :key="item.locale"
                  :color="item.exists ? 'neutral' : 'warning'"
                  :variant="item.exists ? 'subtle' : 'solid'"
                  :icon="item.exists ? undefined : 'i-lucide-alert-circle'"
                >
                  {{ item.exists ? $t(`admin.locales.${item.locale}`) : $t(`admin.localeMissing.${item.locale}`) }}
                </UBadge>
                <UBadge
                  :color="entry.hasDraft ? 'warning' : 'neutral'"
                  variant="subtle"
                >
                  {{ entry.hasDraft ? $t('admin.draft') : $t('admin.statePublished') }}
                </UBadge>
              </span>
            </NuxtLink>
          </li>
        </ul>
      </div>

      <UModal
        v-model:open="createOpen"
        :title="$t('admin.newDraft')"
        :description="$t('admin.newDraftHelp')"
      >
        <template #body>
          <UFormField
            :label="$t('admin.path')"
            :description="resolvedPath"
            :error="createError || undefined"
          >
            <UInput
              v-model="stem"
              :placeholder="$t('admin.pathPlaceholder')"
              class="w-full"
              autofocus
              @keydown.enter.prevent="createDraft"
            />
          </UFormField>
        </template>
        <template #footer>
          <UButton
            color="neutral"
            variant="ghost"
            :label="$t('admin.cancel')"
            @click="createOpen = false"
          />
          <UButton
            :label="$t('admin.create')"
            :loading="creating"
            @click="createDraft"
          />
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>

<script setup lang="ts">
import { isContentCollection } from '~~/shared/admin/collections'
import type { ListedDocument } from '~~/shared/admin/locales'
import { parseContentPath } from '~~/shared/admin/paths'

type Entry = ListedDocument

definePageMeta({
  layout: 'admin',
  auth: 'user',
})
defineI18nRoute(false)

const route = useRoute()
const { t, locale } = useI18n()
const collection = computed(() => String(route.params.collection))
const query = ref('')
const state = ref('all')
const stem = ref('')
const creating = ref(false)
const createOpen = ref(false)
const createError = ref('')

const { data, error, refresh, status } = await useFetch('/api/admin/entries', {
  lazy: true,
  server: false,
  query: computed(() => ({ collection: collection.value })),
})
trackAdminLoading(status)

const listReady = computed(() => data.value?.collection === collection.value)
const entries = computed(() => listReady.value ? data.value?.entries ?? [] : [])
const title = computed(() => {
  return isContentCollection(collection.value)
    ? t(`admin.collections.${collection.value}`)
    : collection.value
})

const filters = computed(() => [
  { label: t('admin.filters.all'), value: 'all' },
  { label: t('admin.filters.draft'), value: 'draft' },
  { label: t('admin.filters.published'), value: 'published' },
])

const hiddenImages = ref<Record<string, true>>({})

function preferred(entry: Entry) {
  const current = locale.value === 'en' ? 'en' : 'fr'
  return entry.locales.find(item => item.locale === current && item.exists)
    ?? entry.locales.find(item => item.exists)
}

function missing(entry: Entry) {
  return entry.locales.some(item => !item.exists)
}

function shown(entry: Entry) {
  const version = preferred(entry)
  return {
    title: version?.title || entry.title,
    description: version?.description || entry.description,
    path: version?.path || entry.path,
  }
}

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return entries.value.filter((entry) => {
    if (state.value === 'draft' && !entry.hasDraft) {
      return false
    }
    if (state.value === 'published' && !entry.hasPublished) {
      return false
    }
    if (!needle) {
      return true
    }
    const haystack = [
      entry.stem,
      entry.title,
      entry.description,
      ...entry.locales.flatMap(item => [item.title, item.description, item.path]),
    ].join(' ').toLowerCase()
    return haystack.includes(needle)
  }).toSorted((left, right) => shown(left).title.localeCompare(shown(right).title, locale.value))
})

const resolvedPath = computed(() => {
  const relative = stem.value.trim().replace(/^\/+/, '')
  if (!relative || !isContentCollection(collection.value)) {
    return ''
  }
  const withExtension = relative.endsWith('.md') ? relative : `${relative}.md`
  return `${collection.value}/${withExtension}`
})

function editLink(path: string) {
  return { path: `/admin/${collection.value}/edit`, query: { path } }
}

function hideImage(path: string) {
  hiddenImages.value = { ...hiddenImages.value, [path]: true }
}

function openCreate() {
  createError.value = ''
  stem.value = ''
  createOpen.value = true
}

async function createDraft() {
  createError.value = ''
  if (!isContentCollection(collection.value) || !parseContentPath(collection.value, resolvedPath.value).ok) {
    createError.value = t('admin.invalidPath')
    return
  }

  creating.value = true
  try {
    const title = resolvedPath.value.split('/').pop()?.replace(/\.md$/, '') ?? ''
    await $fetch('/api/admin/drafts', {
      method: 'PUT',
      body: {
        collection: collection.value,
        path: resolvedPath.value,
        frontmatter: { title },
        body: collection.value === 'articles' ? '' : `# ${title}\n`,
      },
    })
    await refresh()
    createOpen.value = false
    await navigateTo(editLink(resolvedPath.value))
  }
  catch {
    createError.value = t('admin.saveError')
  }
  finally {
    creating.value = false
  }
}

useHead({
  title: () => `${t('admin.title')} / ${title.value}`,
})
</script>

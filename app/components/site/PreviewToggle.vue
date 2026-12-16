<template>
  <ClientOnly>
    <div
      v-if="visible"
      class="fixed right-3 bottom-3 z-50 flex gap-1"
    >
      <NuxtLink
        :to="editTo"
        class="border-tone/40 bg-paper/80 text-ink flex size-8 items-center justify-center rounded-full border backdrop-blur-sm transition hover:opacity-100"
        :class="enabled ? 'opacity-100' : 'opacity-60'"
        :aria-label="$t('preview.edit')"
        :title="$t('preview.edit')"
      >
        <UIcon
          name="i-lucide-pencil"
          class="size-4"
        />
      </NuxtLink>
      <button
        type="button"
        class="border-tone/40 bg-paper/80 text-ink flex size-8 items-center justify-center rounded-full border backdrop-blur-sm transition hover:opacity-100"
        :class="enabled ? 'opacity-100' : 'opacity-60'"
        :aria-pressed="enabled"
        :aria-label="enabled ? $t('preview.active') : $t('preview.toggle')"
        :title="enabled ? $t('preview.active') : $t('preview.toggle')"
        @click="onLive"
      >
        <UIcon
          :name="enabled ? 'i-lucide-eye' : 'i-lucide-eye-off'"
          class="size-4"
        />
      </button>
    </div>
  </ClientOnly>
</template>

<script setup lang="ts">
import { safeRedirect, withLiveReturn } from '~~/shared/admin/redirect'
import { siteEditorCookie } from '~~/shared/site/editor'
import { adminEditHref } from '~~/shared/site/route-content'

const route = useRoute()
const remembered = useCookie(siteEditorCookie, {
  decode: value => value,
  encode: value => value,
})
const { admin, enabled, toggle } = await useSitePreview()
const editHref = computed(() => adminEditHref(route.path))
const known = computed(() => remembered.value === '1')
const visible = computed(() => Boolean(editHref.value) && (admin.value || known.value))
const editTo = computed(() => {
  const href = editHref.value
  if (!href) {
    return '/admin'
  }
  if (admin.value) {
    return href
  }
  return `/admin/login?redirect=${encodeURIComponent(href)}`
})

let enablingLive = false

async function onLive() {
  if (!admin.value) {
    const redirect = safeRedirect(withLiveReturn(route.fullPath), route.fullPath)
    await navigateTo(`/admin/login?redirect=${encodeURIComponent(redirect)}`)
    return
  }
  await toggle()
}

watch([admin, () => route.query.live], async ([isAdmin, live]) => {
  if (live !== '1' || !isAdmin || enablingLive) {
    return
  }
  enablingLive = true
  try {
    if (!enabled.value) {
      await toggle()
    }
    const query = { ...route.query }
    delete query.live
    await navigateTo({ path: route.path, query }, { replace: true })
  }
  finally {
    enablingLive = false
  }
}, { immediate: true })
</script>

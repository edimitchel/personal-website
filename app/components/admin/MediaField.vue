<template>
  <div class="flex min-w-0 items-center gap-2">
    <img
      v-if="preview"
      :src="preview"
      alt=""
      class="size-9 shrink-0 rounded-md bg-[var(--ui-bg-accented)] object-contain"
    >
    <UButton
      size="xs"
      color="neutral"
      variant="subtle"
      icon="i-lucide-image"
      :label="text ? $t('admin.media.replace') : $t('admin.media.choose')"
      @click="choose"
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
      @click="model = ''"
    />
  </div>
</template>

<script setup lang="ts">
import { mediaPreview } from '~~/shared/admin/media'

const model = defineModel<string>({ required: true })
const { pick } = useMediaLibrary()

const text = computed(() => model.value.trim())
const preview = computed(() => mediaPreview(text.value))

async function choose() {
  const next = await pick(text.value)
  if (next) {
    model.value = next
  }
}
</script>

<template>
  <div class="admin-slug">
    <input
      v-model="model"
      class="admin-slug-input"
      autocomplete="off"
      spellcheck="false"
      :placeholder="suggestion || $t('admin.fields.slug')"
      :aria-label="$t('admin.fields.slug')"
    >
    <UTooltip
      v-if="canApply"
      :text="$t('admin.useSlug', { slug: suggestion })"
    >
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        icon="i-lucide-check"
        :aria-label="$t('admin.useSlug', { slug: suggestion })"
        @click="model = suggestion"
      />
    </UTooltip>
  </div>
</template>

<script setup lang="ts">
import { slugFromTitle } from '~~/shared/admin/document'

const props = defineProps<{
  title: string
}>()

const model = defineModel<string>({ required: true })
const suggestion = computed(() => slugFromTitle(props.title))
const canApply = computed(() => Boolean(suggestion.value) && suggestion.value !== model.value.trim())
</script>

<style scoped>
.admin-slug {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  min-width: 0;
}

.admin-slug-input {
  min-width: 0;
  flex: 1;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--admin-muted);
  font-size: 0.8125rem;
  line-height: 1.25rem;
  outline: none;
}

.admin-slug-input::placeholder {
  color: #a1a1aa;
}
</style>

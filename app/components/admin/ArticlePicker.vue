<template>
  <USelectMenu
    :model-value="model || undefined"
    :items="items"
    value-key="value"
    :placeholder="$t('admin.pickArticle')"
    :search-input="{ placeholder: $t('admin.searchArticle') }"
    :filter-fields="['label', 'description']"
    icon="i-lucide-newspaper"
    clear
    size="sm"
    variant="subtle"
    color="neutral"
    class="w-full"
    @update:model-value="onSelect"
  />
</template>

<script setup lang="ts">
import { articleChoices } from '~~/shared/admin/articles'
import type { ContentLocale, ListedDocument } from '~~/shared/admin/locales'

const props = defineProps<{
  locale: ContentLocale
}>()

const model = defineModel<string>({ required: true })

const { data } = useFetch<{ entries: ListedDocument[] }>('/api/admin/entries', {
  query: { collection: 'articles' },
  key: 'admin-article-choices',
})

const items = computed(() => articleChoices(data.value?.entries ?? [], props.locale, model.value))

function onSelect(value: unknown) {
  model.value = value == null ? '' : String(value)
}
</script>

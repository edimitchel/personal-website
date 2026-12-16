<template>
  <UBreadcrumb
    :items="items"
    :ui="{ separatorIcon: 'size-3.5', list: 'gap-1' }"
  />
</template>

<script setup lang="ts">
import { isContentCollection } from '~~/shared/admin/collections'

const props = defineProps<{
  current?: string
}>()

const route = useRoute()
const { t } = useI18n()

const items = computed(() => {
  const collection = typeof route.params.collection === 'string' ? route.params.collection : ''
  const atHome = route.path === '/admin' || route.path === '/admin/'
  const trail: { label: string, to?: string }[] = [{
    label: t('admin.title'),
    ...(atHome ? {} : { to: '/admin' }),
  }]
  if (!collection) {
    if (props.current) {
      trail.push({ label: props.current })
    }
    return trail
  }
  const label = isContentCollection(collection)
    ? t(`admin.collections.${collection}`)
    : collection
  trail.push(props.current
    ? { label, to: `/admin/${collection}` }
    : { label })
  if (props.current) {
    trail.push({ label: props.current })
  }
  return trail
})
</script>

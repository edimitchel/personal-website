<template>
  <h4 class="m-0 mb-2 text-2xl font-semibold">
    {{ title || text('about.services') }}
  </h4>
</template>

<script setup lang="ts">
defineProps<{
  title?: string
}>()

const { text } = useContentText()
</script>

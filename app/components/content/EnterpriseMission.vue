<template>
  <div>
    <h4 class="m-0 mb-2 text-2xl font-semibold">
      {{ title || text('about.mission') }}
    </h4>
    <div class="text-tone-600 m-0 leading-relaxed text-balance">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title?: string
}>()

const { text } = useContentText()
</script>

<style scoped>
div :deep(p) {
  margin: 0;
}
</style>

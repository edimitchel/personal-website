<template>
  <div class="flex flex-wrap gap-1">
    <span 
      v-for="category in categories" 
      :key="category"
      class="px-2 py-1 text-xs bg-tone-300 text-tone-900 rounded"
    >
      {{ category }}
    </span>
  </div>
</template>

<script setup lang="ts">
interface Props {
  categories: string[]
}

defineProps<Props>()
</script>

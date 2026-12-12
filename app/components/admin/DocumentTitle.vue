<template>
  <input
    v-model="model"
    class="admin-doc-title"
    autocomplete="off"
    :placeholder="$t('admin.documentTitle')"
    :aria-label="$t('admin.documentTitle')"
    :aria-invalid="required && !model.trim() ? true : undefined"
  >
  <p
    v-if="required && !model.trim()"
    class="text-error text-[0.8125rem] leading-5"
  >
    {{ $t('admin.missingTitle') }}
  </p>
  <slot />
</template>

<script setup lang="ts">
defineProps<{
  required?: boolean
}>()

const model = defineModel<string>({ required: true })
</script>

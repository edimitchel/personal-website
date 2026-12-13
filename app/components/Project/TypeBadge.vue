<template>
  <span
    :class="badgeClasses"
    class="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium"
  >
    <UIcon
      :name="iconName"
      class="size-3.5 shrink-0"
    />
    {{ typeLabel }}
  </span>
</template>

<script setup lang="ts">
interface Props {
  type: string
}

const props = defineProps<Props>()
const { t } = useI18n()

const typeConfig = computed(() => {
  switch (props.type) {
    case 'consulting':
      return {
        label: t('project.types.consulting'),
        classes: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
        icon: 'i-heroicons-briefcase',
      }
    case 'experience':
      return {
        label: t('project.types.experience'),
        classes: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
        icon: 'i-heroicons-building-office',
      }
    case 'application':
      return {
        label: t('project.types.application'),
        classes: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
        icon: 'i-heroicons-device-phone-mobile',
      }
    case 'website':
      return {
        label: t('project.types.website'),
        classes: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200',
        icon: 'i-heroicons-globe-alt',
      }
    case 'static':
      return {
        label: t('project.types.static'),
        classes: 'bg-tone-300 text-tone-900',
        icon: 'i-heroicons-document',
      }
    default:
      return {
        label: props.type,
        classes: 'bg-tone-300 text-tone-900',
        icon: 'i-heroicons-tag',
      }
  }
})

const typeLabel = computed(() => typeConfig.value.label)
const badgeClasses = computed(() => typeConfig.value.classes)
const iconName = computed(() => typeConfig.value.icon)
</script>

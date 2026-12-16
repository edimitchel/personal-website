<template>
  <div class="site-canvas @container">
    <ClientOnly>
      <Background />
    </ClientOnly>
    <LayoutHeader
      :links
      :with-emoji="info.withEmoji"
      :description="info.description"
      :messages
      :header-color="headerColor"
      :emojis="info.emojis"
      :options="info.options"
    />
    <main class="container md:p-16 md:pt-4">
      <div id="modals" />
      <slot />
    </main>
    <SitePreviewToggle />
    <LayoutFooter />
  </div>
</template>

<script setup lang="ts">
import { isBirthday } from '~/utils'

const { t } = useI18n()
const appConfig = useAppConfig()
const { messages, color, withEmoji } = storeToRefs(layoutStore())

const links = computed(() => [{
  path: '/',
  name: t('header.about'),
}, {
  path: '/projects',
  name: t('header.projects'),
}, {
  path: '/articles',
  name: t('header.articles'),
}])

const headerColor = color
const info = computed(() => ({
  title: appConfig.information?.title,
  description: appConfig.information?.description,
  withEmoji: withEmoji.value,
  options: {
    github: appConfig.information?.socials?.github,
    linkedin: appConfig.information?.socials?.linkedin,
    isBirthday: appConfig.information?.birthdate ? isBirthday(appConfig.information?.birthdate) : false,
  },
  emojis: {
    normal: appConfig.information?.icons?.normal ?? [],
    birthday: appConfig.information?.icons?.birthday ?? [],
  },
}))

export type LayoutHeaderProps = typeof info.value
</script>

<style scoped>
@reference "../assets/css/main.css";

.site-canvas {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  min-width: 0;
}

.container {
  @apply px-4 mx-auto border-0 font-serif max-w-[600px] box-border;
  flex: 1;
}
</style>

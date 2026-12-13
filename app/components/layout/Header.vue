<template>
  <header class="header">
    <CircleBackground
      class="background"
      :color="circleColor"
      :pulse="pulse"
      :image="headerCover"
    />
    <div
      v-if="headerImage && !headerCover"
      class="icons-bottom"
    >
      <SocialIcon
        v-if="options.github"
        platform="github"
        :username="options.github"
      />
      <SocialIcon
        v-if="options.linkedin"
        platform="linkedin"
        :username="options.linkedin"
      />
    </div>
    <NuxtLinkLocale
      to="/"
      class="logo"
    >
      <Transition name="balance-center">
        <img
          v-if="headerImage && !headerCover"
          :key="headerImage.src"
          :src="headerImage.src"
          :alt="headerImage.title"
        >
      </Transition>
    </NuxtLinkLocale>
    <div class="titles">
      <Transition
        v-if="computedName"
        name="balance"
      >
        <CurvedText
          :key="computedName"
          class="title-header"
          :alone="messages.length === 0"
          :text="computedName"
        />
      </Transition>
      <MessageCarousel
        v-slot="{ message, level = 2 }"
        transition-name="rise"
        :list="messages"
      >
        <CurvedText
          v-if="message"
          :key="message"
          :title-level="level"
          class="subtitle-header"
          :text="message"
        />
      </MessageCarousel>
    </div>

    <ClientOnly>
      <nav
        v-if="noMenu || hideMenu"
        class="navigation"
        :class="{ hidden: hideMenu }"
      >
        <SwitchLocalePathLink
          :locale="locale === 'fr' ? 'en' : 'fr'"
          class="lang-switcher absolute flex h-7 w-7 items-center justify-center rounded-full cursor-pointer backdrop-blur-sm hover:backdrop-blur-none hover:ring-2 hover:ring-tone-600 md:text-xl"
          :class="{ 'saturate-0 opacity-50 text-xl': store.notTranslated }"
          :title="store.notTranslated ? $t('header.switchLanguageNotTranslated') : $t('header.switchLanguage')"
        >
          <Transition
            mode="out-in"
            name="fade"
          >
            <UIcon
              :key="locale"
              :name="locale === 'fr' ? 'i-noto-v1-flag-for-flag-france' : 'i-noto-v1-flag-for-flag-united-kingdom'"
            />
          </Transition>
        </SwitchLocalePathLink>
        <button
          class="mode-switcher absolute flex h-7 w-7 items-center justify-center rounded-full cursor-pointer backdrop-blur-sm hover:backdrop-blur-none hover:ring-2 hover:ring-tone-600 md:text-lg"
          :aria-label="$t('header.cycleModes')"
          @click="cycleModes"
        >
          <Transition
            name="fade"
            mode="out-in"
          >
            <UIcon
              v-if="mode.preference === 'dark'"
              key="dark"
              name="i-line-md-lightbulb-off-twotone"
            />
            <UIcon
              v-else-if="mode.preference === 'light'"
              key="light"
              name="i-line-md-lightbulb-twotone"
            />
            <UIcon
              v-else
              key="system"
              name="i-line-md-light-dark"
            />
          </Transition>
        </button>
        <ul>
          <li
            v-for="(item, index) in props.links"
            :key="item.path"
            :style="{ '--index': index, '--count': props.links?.length }"
          >
            <NuxtLinkLocale
              :to="item.path"
              :class="[item.class, { 'router-link-active': isSectionActive(item.path) }]"
              :aria-current="isSectionActive(item.path) ? 'page' : undefined"
            >
              {{ item.name }}
            </NuxtLinkLocale>
          </li>
        </ul>
        <button
          class="contact-button absolute flex h-7 w-7 items-center justify-center rounded-full text-lg cursor-pointer backdrop-blur-sm hover:backdrop-blur-none hover:ring-2 hover:ring-tone-600 md:h-8 md:w-8 md:text-2xl"
          :aria-label="$t('header.contact')"
          @click="contactVisible = !contactVisible"
        >
          <UIcon name="i-line-md-chat-round-dots" />
        </button>
        <Teleport to="#modals">
          <div
            v-if="contactVisible"
            class="fixed w-screen h-lvh inset-0 p-10 backdrop-blur-sm z-[110]"
            @click.self="contactVisible = false"
          >
            <UIcon
              name="i-line-md-close"
              class="absolute text-xl left-1/2 -translate-x-1/2 top-5 block cursor-pointer text-paper"
              @click="contactVisible = false"
            />
            <ContactForm
              :is-visible="contactVisible"
              class="text-ink"
              @update:is-visible="contactVisible = $event"
            />
          </div>
        </Teleport>
      </nav>
    </ClientOnly>
  </header>
</template>

<script setup lang="ts">
import type { LayoutHeaderProps } from '~/layouts/default.vue'
import type { MessageObject } from '~/stores/layout'
import { random } from '~/utils'
import { useI18n } from 'vue-i18n'

const { locale } = useI18n()

const mode = useColorMode()

const contactVisible = ref(false)

const store = layoutStore()

const route = useRoute()
const localePath = useLocalePath()

function isSectionActive(path: string) {
  const current = route.path.replace(/\/+$/, '') || '/'
  const target = localePath(path).replace(/\/+$/, '') || '/'
  if (path === '/') return current === target
  return current === target || current.startsWith(`${target}/`)
}

const props = defineProps<{
  links?: { path: string, class?: string, name: string }[]
  description?: string
  messages: (string | MessageObject)[]
  headerColor?: string[]
  emojis?: {
    birthday: string[]
    normal: string[]
  }
  options: LayoutHeaderProps['options']
  withEmoji: boolean
}>()

const cycleCount = ref(0)

const cycleModes = () => {
  const modes = ['dark', 'light']
  const index = modes.indexOf(mode.value)
  if (mode.preference !== 'system') {
    cycleCount.value++
  }
  if (mode.preference !== 'system' && cycleCount.value >= 2) {
    mode.preference = 'system'
    cycleCount.value = 0
  }
  else {
    mode.preference = modes[(index + 1) % modes.length]!
  }
}

const headerImage = computed(() => {
  return store.headerImage
})

const headerCover = computed(() => {
  return store.headerCover
})

const hideMenu = ref(false)

const noMenu = computed(() => {
  return (props.links?.length ?? 0) > 0
})

const titleEmoji = useState<string | undefined>('header-title-emoji', () => {
  if (!props.withEmoji) {
    return undefined
  }

  const emojiList = (props.options.isBirthday ? props.emojis?.birthday : props.emojis?.normal) ?? []
  return emojiList.length ? random(emojiList) : undefined
})

const computedName = computed(() => {
  const title = store.title
  if (!title) {
    return undefined
  }
  if (!props.withEmoji || !titleEmoji.value) {
    return title
  }

  const [first, ...rest] = title.split(' ')
  if (!rest.length) {
    return title
  }

  return `${first} ${titleEmoji.value} ${rest.join(' ')}`
})

const circleColor = computed(() => {
  return props.headerColor || undefined
})

const { isLoading: pulse } = useLoadingIndicator()
</script>

<style scoped>
@reference "../../assets/css/main.css";

.header {
  height: 238px;
  @apply overflow-hidden flex items-center flex-col text-center relative pt-2 flex-shrink-0 z-50 text-ink transition-colors duration-200;
}

@media screen and (min-height: 400px) and (min-width: 1024px) {
  .header {
    @apply sticky;
    top: -143px;
  }
}

.logo {
  width: 150px;
  min-width: 150px;
  height: 150px;
  flex-shrink: 0;
  border-radius: 100%;
  cursor: pointer;
  z-index: 100;
  overflow: hidden;
  margin-top: -15px;
  position: relative;
  transition: all 150ms ease;

  & img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}

.logo:hover {
  transform: scale(0.95);
}

.logo img {
  height: 100%;
  object-fit: contain;
}

.icons-bottom,
.icons-top {
  max-width: 140px;
  @apply flex justify-between absolute w-full;
}

.icons-top {
  z-index: 200;
}

.icons-bottom {
  top: 120px;
}

.titles {
  height: 60px;
  flex-shrink: 0;
  z-index: -1;
  position: relative;
  width: 600px;
  top: -20px;
}

.title-header {
  transition: all 0.3s;
  position: absolute;
  inset: 0;
  width: 100%;
  @apply text-2xl font-serif font-black flex items-center justify-center;
}

@variant md {
  .title-header {
    @apply text-2xl;
  }
}

.subtitle-header {
  position: absolute;
  top: 7px;
  width: 100%;
  @apply uppercase font-medium flex items-center justify-center;
}

.subtitle-header.level-1 {
  @apply text-sm;
}

.subtitle-header.level-2 {
  @apply text-xs;
}

@variant md {
  .subtitle-header.level-1 {
    @apply text-lg;
  }

  .subtitle-header.level-2 {
    @apply text-sm;
  }
}

.header :deep(.side-shadow.background) {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: -1;
  margin: 0;
  max-width: none;
}

.navigation {
  position: absolute;
  bottom: 0px;
  height: 35px;
  @apply font-serif text-ink transition-colors duration-200;
}

.navigation.hidden {
  height: 0;
  opacity: 0;
}

ul {
  @apply flex m-0 p-0 list-none;
}

ul li {
  @apply leading-none align-middle w-20;

  --mid: calc(round(down, var(--count) / 2));
  --delta: calc(var(--index) - var(--mid));

  transform: rotateZ(calc(-12.7deg * var(--delta))) translate(calc(-6px * var(--delta)), calc(min((9.7px * var(--delta)), (9.7px * var(--delta)) * -1)));
  transform-origin: rotate(calc(150% * var(--delta))) 0%;
}

ul a {
  @apply block mx-2 my-1 rounded-full transition-all;
  position: relative;
}

ul a:after {
  content: '';
  position: absolute;
  inset: 0;
  height: 10px;
  top: 10px;
  border-radius: 100%;
  pointer-events: none;
  transition: all 200ms ease;
  filter: blur(4px);
  z-index: -1;
}

ul a:hover:after,
ul a:focus-visible:after {
  background-color: rgba(0, 0, 0, 0.15);
}

ul a::before {
  content: '';
  position: absolute;
  transition: all 200ms ease;
  inset: 10%;
  bottom: -7px;
  top: auto;
  height: 2px;
  border-radius: 0 0 80% 80%;
}

ul a.router-link-active::before {
  @apply bg-tone-600 pointer-events-none -z-[1] bottom-[-6px];
}

.mode-switcher {
  bottom: 46px;
  right: 93%;
  rotate: 21.5deg;
  transition: all 400ms ease;
}

@variant md {
  .mode-switcher {
    bottom: 48px;
    right: 94%;
  }
}

.contact-button {
  --contact-tilt: -22.5deg;
  bottom: 45px;
  left: 92%;
  right: auto;
  rotate: var(--contact-tilt);
  transition: all 400ms ease;
}

.contact-button > :deep(.iconify) {
  width: 1em;
  height: 1em;
  rotate: calc(var(--contact-tilt) * -1);
}

@variant md {
  .contact-button {
    --contact-tilt: -23.5deg;
    bottom: 44px;
    left: 94%;
  }
}

:deep(a.lang-switcher) {
  bottom: 58px;
  right: 105%;
  rotate: 30deg;
  transition: all 400ms ease;
}

@variant md {
  :deep(a.lang-switcher) {
    bottom: 62px;
    right: 107%;
    rotate: 34deg;
  }
}
</style>

<template>
  <div
    ref="containerRef"
    class="w-full h-[320px] md:h-[300px]"
  >
    <div
      class="carousel absolute overflow-hidden inset-x-0 py-4 mb-4 w-full"
      :style="{
        maxWidth: maxWidth ? `${maxWidth}px` : '100%',
      }"
    >
      <div
        class="relative mb-6 w-full min-h-[170px] touch-pan-y"
        v-on="sliderEvents"
        @touchstart.passive="onTouchStart"
        @touchend="onTouchEnd"
        @touchcancel="onTouchCancel"
      >
        <div
          v-if="!isInitialized"
          class="absolute inset-0 flex items-center justify-center text-center"
        >
          <div class="text-tone-600 animate-pulse">
            {{ $t('carousel.loading') }}...
          </div>
        </div>
        <Motion
          v-if="isInitialized"
          tag="div"
          class="flex"
          drag="x"
          :drag-constraints="dragConstraints"
          :style="{
            gap: `${GAP}px`,
            x: motionX,
          }"
          :animate="{ x: -(currentIndex * trackItemOffset) + (viewportWidth / 2 - (itemWidth) / 2) }"
          :transition="SPRING_OPTIONS"
          @drag-start="onDragStart"
          @drag-end="handleDragEnd"
        >
          <Motion
            v-for="(item, index) in items"
            :key="index"
            tag="div"
            :class="[
              'relative shrink-0 flex flex-col cursor-grab active:cursor-grabbing min-h-[150px]',
              'items-start justify-between bg-paper shadow-sm shadow-tone/40 rounded-lg p-2',
              'transition-opacity duration-500',
            ]"
            :style="{
              width: itemWidth > 0 ? `${itemWidth}px` : '100%',
              height: '100%',
            }"
            :transition="SPRING_OPTIONS"
          >
            <div
              v-if="!$slots.default"
              class="p-1 text-tone-900"
            >
              <div class="mb-1 font-black text-lg">
                {{ item.title }}
              </div>
              <p class="text-sm">
                {{ item.description }}
              </p>
              <div
                v-if="item.icons"
                class="my-4"
              >
                <span class="flex gap-2 items-center">
                  <UIcon
                    v-for="icon in Array.isArray(item.icons) ? item.icons : [item.icons]"
                    :key="icon"
                    :name="icon"
                    class="text-paper text-xl"
                  />
                </span>
              </div>
            </div>
            <slot
              v-else
              :item="item"
            />
          </Motion>
        </Motion>
      </div>

      <div
        v-if="isInitialized"
        class="flex w-full justify-center pt-4 gap-2"
      >
        <Motion
          v-for="(_, index) in items"
          :key="index"
          tag="div"
          :class="[
            'h-3 w-3 rounded-full transition-colors duration-150 border border-tone-600 cursor-pointer',
            currentIndex % items.length === index
              ? 'bg-tone-600'
              : 'bg-tone-100',
          ]"
          :transition="{ duration: 0.15 }"
          @click="() => setCurrentIndex(index)"
        />
        <Transition
          name="fade"
          mode="out-in"
        >
          <button
            :key="isAutoplaying ? 'pause' : 'play'"
            class="inline-flex size-3 cursor-pointer items-center justify-center rounded-full ring-1 ring-tone-600"
            :aria-label="$t('carousel.toggle_autoplay')"
            @click="() => isAutoplaying ? stopAutoplay() : startAutoplay()"
          >
            <UIcon
              class="size-2.5"
              :name="isAutoplaying ? 'i-ic-baseline-pause' : 'i-ic-baseline-play-arrow'"
            />
          </button>
        </Transition>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
</script>

<script setup lang="ts">
import { Motion, useMotionValue } from 'motion-v'
import { useTemplateRef } from 'vue'

export interface CarouselItem {
  id: string
  title: string
  description: string
  icons?: string | string[]
  [key: string]: unknown
}

export interface CarouselProps {
  items?: CarouselItem[]
  maxWidth?: number
  autoplay?: boolean
  autoplayDelay?: number
  pauseOnHover?: boolean
}

const SWIPE_THRESHOLD = 48
const VELOCITY_THRESHOLD = 500
const GAP = 16
const SPRING_OPTIONS = { type: 'spring' as const, stiffness: 300, damping: 30, bounce: 0 }

const props = withDefaults(defineProps<CarouselProps>(), {
  items: () => [],
  autoplay: true,
  autoplayDelay: 5000,
  pauseOnHover: true,
  maxWidth: undefined,
})

const containerWidth = ref(0)
const viewportWidth = ref(0)
const itemWidth = computed(() => containerWidth.value)
const trackItemOffset = computed(() => itemWidth.value + GAP)

const currentIndex = ref<number>(0)
const motionX = useMotionValue(0)
const isAutoplaying = ref<boolean>(false)

const containerRef = useTemplateRef<HTMLDivElement>('containerRef')
let autoplayTimer: number | null = null

const dragConstraints = computed(() => {
  if (!isInitialized.value || props.items.length === 0) {
    return { left: 0, right: 0 }
  }

  // Calculate the total width of all items including gaps (subtracting the last gap)
  const totalTrackWidth = trackItemOffset.value * props.items.length - GAP

  const centerOffset = (viewportWidth.value - itemWidth.value) / 2
  const rightConstraint = centerOffset
  const leftConstraint = -(totalTrackWidth - itemWidth.value - centerOffset)

  return {
    left: leftConstraint,
    right: rightConstraint,
  }
})

const setCurrentIndex = (index: number) => {
  currentIndex.value = index
  stopAutoplay()
}

interface DragInfo {
  offset: { x: number, y: number }
  velocity: { x: number, y: number }
}

let swipeStartX = 0
let swipeStartY = 0
let swipeHandled = false

function stepCarousel(direction: 1 | -1) {
  if (swipeHandled || props.items.length === 0) return
  const next = direction > 0
    ? Math.min(currentIndex.value + 1, props.items.length - 1)
    : Math.max(currentIndex.value - 1, 0)
  if (next === currentIndex.value) return
  swipeHandled = true
  currentIndex.value = next
  stopAutoplay()
}

function onTouchStart(event: TouchEvent) {
  const touch = event.changedTouches[0]
  if (!touch) return
  swipeStartX = touch.clientX
  swipeStartY = touch.clientY
  swipeHandled = false
}

function onTouchEnd(event: TouchEvent) {
  const touch = event.changedTouches[0]
  if (!touch) return
  const dx = touch.clientX - swipeStartX
  const dy = touch.clientY - swipeStartY
  if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return
  if (event.cancelable) event.preventDefault()
  stepCarousel(dx < 0 ? 1 : -1)
}

function onTouchCancel() {
  swipeHandled = false
}

function onDragStart(event: Event) {
  if ('pointerType' in event && (event as PointerEvent).pointerType === 'touch') return
  swipeHandled = false
}

const handleDragEnd = (event: Event, info: DragInfo) => {
  if (swipeHandled) return
  if ('pointerType' in event && (event as PointerEvent).pointerType === 'touch') return
  const offset = info.offset.x
  const velocity = info.velocity.x

  if (offset < -SWIPE_THRESHOLD || velocity < -VELOCITY_THRESHOLD) {
    stepCarousel(1)
  }
  else if (offset > SWIPE_THRESHOLD || velocity > VELOCITY_THRESHOLD) {
    stepCarousel(-1)
  }
}

const startAutoplay = () => {
  if (props.autoplay) {
    isAutoplaying.value = true
    autoplayTimer = window.setInterval(() => {
      const nextIndex = currentIndex.value + 1
      if (nextIndex >= props.items.length) {
        stopAutoplay()
      }
      else {
        currentIndex.value = nextIndex
      }
    }, props.autoplayDelay)
  }
}

const stopAutoplay = () => {
  if (autoplayTimer) {
    clearInterval(autoplayTimer)
    autoplayTimer = null
    isAutoplaying.value = false
  }
}

const restartAutoplay = () => {
  stopAutoplay()
  startAutoplay()
}

const handleMouseEnter = () => {
  if (props.pauseOnHover) {
    stopAutoplay()
  }
}

watch(
  [
    () => props.autoplay,
    () => props.autoplayDelay,
    () => props.items.length,
    () => props.pauseOnHover,
  ],
  () => {
    restartAutoplay()
  },
)

const updateContainerWidth = () => {
  setTimeout(() => {
    if (containerRef.value) {
      containerWidth.value = containerRef.value.clientWidth
      viewportWidth.value = document.documentElement.clientWidth
    }
  }, isInitialized.value ? 0 : 400)
}

// Hide items until container width is calculated
const isInitialized = computed(() => containerWidth.value > 0)

onMounted(() => {
  updateContainerWidth()
  window.addEventListener('resize', updateContainerWidth)
  startAutoplay()
})

onUnmounted(() => {
  window.removeEventListener('resize', updateContainerWidth)
  stopAutoplay()
})

const sliderEvents = computed(() => {
  return props.pauseOnHover
    ? {
        mouseenter: handleMouseEnter,
      }
    : {}
})
</script>

<style scoped>
@reference "../assets/css/main.css";

.carousel {
  mask-image: linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%);
}

@variant md {
  .carousel {
    mask-image: linear-gradient(to right, transparent 0%, black 20%, black 80%, transparent 100%);
  }
}
</style>

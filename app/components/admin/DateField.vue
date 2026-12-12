<template>
  <UInputDate
    :model-value="value"
    :locale="locale"
    size="sm"
    variant="subtle"
    color="neutral"
    class="w-full"
    @update:model-value="onInput"
  >
    <template #trailing>
      <span class="inline-flex items-center">
        <UButton
          v-if="value"
          icon="i-lucide-x"
          size="xs"
          color="neutral"
          variant="link"
          class="px-0"
          :aria-label="$t('admin.clearDate')"
          @click.stop="clear"
        />
        <UPopover v-model:open="open">
          <UButton
            icon="i-lucide-calendar"
            size="xs"
            color="neutral"
            variant="link"
            class="px-0"
            :aria-label="$t('admin.pickDate')"
          />
          <template #content>
            <UCalendar
              :model-value="value"
              :locale="locale"
              :placeholder="month"
              class="p-2"
              @update:model-value="onCalendar"
            />
          </template>
        </UPopover>
      </span>
    </template>
  </UInputDate>
</template>

<script setup lang="ts">
import { getLocalTimeZone, parseDate, today, type DateValue } from '@internationalized/date'

const model = defineModel<string>({ required: true })
const { locale } = useI18n()
const open = ref(false)
const acceptPick = ref(false)

const value = computed<DateValue | undefined>(() => {
  const raw = model.value.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return undefined
  }
  try {
    return parseDate(raw)
  }
  catch {
    return undefined
  }
})

const month = computed(() => value.value ?? today(getLocalTimeZone()))

watch(open, (isOpen) => {
  acceptPick.value = false
  if (!isOpen) {
    return
  }
  void nextTick(() => {
    acceptPick.value = true
  })
})

function write(next: unknown) {
  if (!next || typeof next !== 'object' || !('year' in next) || !('month' in next) || !('day' in next)) {
    model.value = ''
    return
  }
  const iso = String(next).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || model.value.slice(0, 10) === iso) {
    return
  }
  model.value = iso
}

function onInput(next: unknown) {
  write(next)
}

function onCalendar(next: unknown) {
  if (!acceptPick.value || !next || typeof next !== 'object' || !('year' in next)) {
    return
  }
  write(next)
  open.value = false
}

function clear() {
  model.value = ''
}
</script>

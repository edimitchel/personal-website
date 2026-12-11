import type { ComputedRef } from 'vue'

export function useSyncedScroll(targets: ComputedRef<Array<HTMLElement | null | undefined>>) {
  let frame = 0

  function onScroll(event: Event) {
    if (frame) {
      return
    }
    const source = event.currentTarget
    if (!(source instanceof HTMLElement)) {
      return
    }
    const max = source.scrollHeight - source.clientHeight
    const ratio = max > 0 ? source.scrollTop / max : 0
    frame = requestAnimationFrame(() => {
      frame = 0
    })
    for (const other of targets.value) {
      if (!other || other === source) {
        continue
      }
      const otherMax = other.scrollHeight - other.clientHeight
      const next = ratio * otherMax
      if (Math.abs(other.scrollTop - next) < 1) {
        continue
      }
      other.scrollTop = next
    }
  }

  watch(targets, (list, _, onCleanup) => {
    const live = list.filter((element): element is HTMLElement => element instanceof HTMLElement)
    for (const element of live) {
      element.addEventListener('scroll', onScroll, { passive: true })
    }
    onCleanup(() => {
      for (const element of live) {
        element.removeEventListener('scroll', onScroll)
      }
    })
  }, { flush: 'post', immediate: true })
}

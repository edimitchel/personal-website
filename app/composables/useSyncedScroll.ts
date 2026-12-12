import type { ComputedRef } from 'vue'

function isHtmlElement(value: unknown): value is HTMLElement {
  return typeof HTMLElement !== 'undefined' && value instanceof HTMLElement
}

export function useSyncedScroll(targets: ComputedRef<Array<HTMLElement | null | undefined>>) {
  if (import.meta.server) {
    return
  }

  let frame = 0

  function onScroll(event: Event) {
    if (frame) {
      return
    }
    const source = event.currentTarget
    if (!isHtmlElement(source)) {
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
    const live = list.filter(isHtmlElement)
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

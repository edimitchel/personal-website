let pending: ((value: string | null) => void) | null = null

export function useMediaLibrary() {
  const open = useState('admin-media-open', () => false)
  const current = useState('admin-media-current', () => '')

  function pick(selected = '') {
    if (import.meta.server) {
      return Promise.resolve(null)
    }
    current.value = selected
    open.value = true
    return new Promise<string | null>((resolve) => {
      pending?.(null)
      pending = resolve
    })
  }

  function finish(value: string | null) {
    const resolve = pending
    pending = null
    open.value = false
    resolve?.(value)
  }

  return { open, current, pick, finish }
}

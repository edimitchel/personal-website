import type { Ref } from 'vue'

type AdminFetchStatus = 'idle' | 'pending' | 'success' | 'error'

export function useAdminLoading() {
  return useState('admin-loading', () => 0)
}

export function trackAdminLoading(status: Ref<AdminFetchStatus>) {
  const count = useAdminLoading()
  let tracked = false

  function sync(next: string) {
    const pending = next === 'pending'
    if (pending === tracked) {
      return
    }
    tracked = pending
    count.value = Math.max(0, count.value + (pending ? 1 : -1))
  }

  watch(status, sync, { immediate: true })
  onScopeDispose(() => sync('idle'))
}

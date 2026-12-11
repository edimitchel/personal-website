import { routeContentPath } from '~~/shared/site/route-content'

export function useSitePreview() {
  const route = useRoute()
  const admin = useState('site-admin', () => false)
  const enabled = useState('site-preview', () => false)
  const markdown = useState<string | null>('site-preview-markdown', () => null)
  const loaded = useState('site-preview-loaded', () => false)
  let ticket = 0

  async function refreshSession() {
    const session = await $fetch('/api/preview')
    admin.value = session.admin
    enabled.value = session.enabled
  }

  async function refreshContent() {
    const current = ++ticket
    const routePath = route.path
    if (!enabled.value) {
      markdown.value = null
      return
    }
    const path = routeContentPath(routePath)
    if (!path) {
      if (current === ticket) {
        markdown.value = null
      }
      return
    }
    const result = await $fetch('/api/live-content', { query: { path } })
    if (current !== ticket || route.path !== routePath) {
      return
    }
    markdown.value = result.markdown
  }

  async function syncRoute() {
    await refreshSession()
    await refreshContent()
  }

  async function toggle() {
    const next = !enabled.value
    const session = await $fetch('/api/preview', {
      method: 'POST',
      body: { enabled: next },
    })
    enabled.value = session.enabled
    await refreshContent()
  }

  onMounted(() => {
    if (loaded.value) {
      return
    }
    loaded.value = true
    void syncRoute()
  })

  watch(() => route.path, () => {
    if (!enabled.value) {
      markdown.value = null
    }
    void syncRoute()
  })

  return { admin, enabled, markdown, toggle }
}

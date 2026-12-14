export async function useSitePreview() {
  const route = useRoute()
  const requestFetch = useRequestFetch()
  const { data, refresh } = await useAsyncData(
    'site-preview',
    async () => {
      const session = await requestFetch<{ admin: boolean, enabled: boolean }>('/api/preview')
      if (!session.admin || !session.enabled) {
        return {
          admin: session.admin,
          enabled: false,
          source: 'file' as const,
          markdown: null as string | null,
          frontmatter: null as Record<string, unknown> | null,
        }
      }
      const result = await requestFetch<{
        source: 'file' | 'draft' | 'published'
        markdown: string | null
        frontmatter: Record<string, unknown> | null
      }>('/api/live-content', { query: { route: route.path } })
      return {
        admin: true,
        enabled: true,
        source: result.source,
        markdown: result.markdown,
        frontmatter: result.frontmatter,
      }
    },
    {
      watch: [() => route.path],
      getCachedData(key, nuxtApp) {
        if (import.meta.client) {
          return undefined
        }
        return nuxtApp.payload.data[key] ?? nuxtApp.static.data[key]
      },
    },
  )

  const admin = computed(() => data.value?.admin ?? false)
  const enabled = computed(() => data.value?.enabled ?? false)
  const active = computed(() => enabled.value && data.value?.source !== 'file')
  const markdown = computed(() => data.value?.markdown ?? null)
  const frontmatter = computed(() => data.value?.frontmatter ?? null)

  async function toggle() {
    await requestFetch('/api/preview', {
      method: 'POST',
      body: { enabled: !enabled.value },
    })
    await refresh()
  }

  return { admin, enabled, active, markdown, frontmatter, toggle }
}

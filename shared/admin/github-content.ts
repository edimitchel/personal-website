export type GithubTreeEntry = {
  name?: string
  type?: string
  object?: {
    text?: string | null
    entries?: GithubTreeEntry[]
  } | null
}

export function filesFromCollectionEntries(collection: string, entries: readonly GithubTreeEntry[] | null | undefined) {
  const files: { path: string, text: string }[] = []
  const walk = (items: readonly GithubTreeEntry[] | null | undefined, prefix: string) => {
    for (const entry of items ?? []) {
      if (!entry.name || entry.name === '.' || entry.name === '..') {
        continue
      }
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name
      const kind = entry.type?.toLowerCase()
      const text = entry.object?.text
      if (kind === 'blob' && entry.name.endsWith('.md') && typeof text === 'string') {
        files.push({ path: `${collection}/${relative}`, text })
        continue
      }
      if (kind === 'tree') {
        walk(entry.object?.entries, relative)
      }
    }
  }
  walk(entries, '')
  return files.sort((left, right) => left.path.localeCompare(right.path))
}

export function githubEnvelopeEntries(data: unknown): GithubTreeEntry[] | null {
  if (!data || typeof data !== 'object') {
    return null
  }
  const record = data as {
    errors?: unknown[]
    data?: { repository?: { object?: { entries?: GithubTreeEntry[] } | null } | null }
  }
  if (Array.isArray(record.errors) && record.errors.length > 0) {
    return null
  }
  const entries = record.data?.repository?.object?.entries
  return Array.isArray(entries) ? entries : null
}

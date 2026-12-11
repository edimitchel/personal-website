export type LiveCopy = {
  status: 'draft' | 'published'
  frontmatter: Record<string, unknown>
  body: string
}

export function selectLiveMarkdown(input: {
  admin: boolean
  preview: boolean
  draft: LiveCopy | null
  published: LiveCopy | null
}) {
  if (!input.admin || !input.preview) {
    return { source: 'file' as const, markdown: null }
  }
  const row = input.draft ?? input.published
  if (!row) {
    return { source: 'file' as const, markdown: null }
  }
  const title = String(row.frontmatter.title ?? '').trim()
  const markdown = title && !row.body.trimStart().startsWith('# ')
    ? `# ${title}\n\n${row.body}`
    : row.body
  return {
    source: row.status === 'draft' ? 'draft' as const : 'published' as const,
    markdown,
  }
}

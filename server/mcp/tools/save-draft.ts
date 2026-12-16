import { z } from 'zod4'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { inspectHeading } from '~~/shared/admin/heading'
import { readContentTarget } from '../../utils/admin-request'
import { saveDraft } from '../../utils/content-drafts'
import { prepareDraftContent } from '../../utils/content-heading'
import { readContentMarkdown } from '../../utils/content-source'

export default defineMcpTool({
  title: 'Enregistrer un brouillon',
  description: 'Enregistre le markdown complet, frontmatter inclus, comme brouillon. Ne publie pas le document et ne crée pas de commit.',
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  scopes: ['content:write'],
  inputSchema: z.object({
    collection: z.enum(['pages', 'articles', 'projects']).describe('Collection du document'),
    path: z.string().min(1).describe('Chemin, par exemple articles/fr/note.md'),
    markdown: z.string().min(1).max(500_000).describe('Markdown complet, avec le frontmatter YAML'),
  }),
  outputSchema: z.object({
    path: z.string(),
    title: z.string(),
    updatedAt: z.number(),
  }),
  async handler({ collection, path, markdown }) {
    const target = readContentTarget(collection, path)
    const split = readContentMarkdown(markdown)
    const about = /::about\b/i.test(split.body)
    let body = split.body
    let frontmatter = split.frontmatter
    let title = String(frontmatter.title ?? '').trim()
    if (about) {
      const heading = await inspectHeading(body)
      title = heading.title || heading.later || title
      if (!title) {
        throw createError({ statusCode: 422, statusMessage: 'missing-h1' })
      }
      frontmatter = { ...frontmatter, title }
    }
    else {
      const prepared = await prepareDraftContent(body, frontmatter, target.collection)
      body = prepared.body
      frontmatter = prepared.frontmatter
      title = prepared.title
    }
    const saved = await saveDraft({
      collection: target.collection,
      path: target.path,
      frontmatter,
      body,
    })
    return {
      path: saved.path,
      title,
      updatedAt: saved.updatedAt,
    }
  },
})

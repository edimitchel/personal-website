import { z } from 'zod4'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { readContentTarget } from '../../utils/admin-request'
import { parseDraftFrontmatter, readDraft } from '../../utils/content-drafts'
import { readPublished, writeContentMarkdown } from '../../utils/content-source'

export default defineMcpTool({
  title: 'Lire un document',
  description: 'Lit le brouillon d’un document s’il existe, sinon la version publiée. Le markdown inclut le frontmatter.',
  annotations: { readOnlyHint: true, openWorldHint: false },
  scopes: ['content:read'],
  inputSchema: z.object({
    collection: z.enum(['pages', 'articles', 'projects']).describe('Collection du document'),
    path: z.string().min(1).describe('Chemin, par exemple articles/fr/note.md'),
  }),
  outputSchema: z.object({
    path: z.string(),
    source: z.enum(['draft', 'published', 'missing']),
    markdown: z.string(),
  }),
  async handler({ collection, path }) {
    const target = readContentTarget(collection, path)
    const draft = await readDraft(target.collection, target.path)
    if (draft) {
      let frontmatter: Record<string, unknown>
      try {
        frontmatter = parseDraftFrontmatter(draft.frontmatter)
      }
      catch {
        frontmatter = {}
      }
      return {
        path: target.path,
        source: 'draft' as const,
        markdown: writeContentMarkdown(frontmatter, draft.body),
      }
    }
    const published = await readPublished(target.path)
    if (!published) {
      return { path: target.path, source: 'missing' as const, markdown: '' }
    }
    return {
      path: target.path,
      source: 'published' as const,
      markdown: writeContentMarkdown(published.frontmatter, published.body),
    }
  },
})

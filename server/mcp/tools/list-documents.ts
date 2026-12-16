import { z } from 'zod4'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { localeFromContentPath } from '~~/shared/admin/articles'
import { listCollectionDocuments } from '../../utils/content-catalog'

const collection = z.enum(['pages', 'articles', 'projects'])

export default defineMcpTool({
  title: 'Lister les documents',
  description: 'Liste les pages, articles ou projets, avec leur langue, leur titre et la présence d’un brouillon. À appeler avant de rédiger.',
  annotations: { readOnlyHint: true, openWorldHint: false },
  scopes: ['content:read'],
  inputSchema: z.object({
    collection: collection.describe('Collection à parcourir'),
  }),
  outputSchema: z.object({
    collection,
    documents: z.array(z.object({
      path: z.string(),
      locale: z.enum(['fr', 'en']),
      title: z.string(),
      description: z.string(),
      hasDraft: z.boolean(),
      hasPublished: z.boolean(),
    })),
  }),
  async handler({ collection: name }) {
    const documents = await listCollectionDocuments(name)
    return {
      collection: name,
      documents: documents.map(document => ({
        path: document.path,
        locale: localeFromContentPath(document.path),
        title: document.title,
        description: document.description,
        hasDraft: document.hasDraft,
        hasPublished: document.hasPublished,
      })),
    }
  },
})

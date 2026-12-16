import type { ContentCollection } from '~~/shared/admin/collections'
import { contentSlug, displayTitle, illustrationFromFrontmatter } from '~~/shared/admin/document'
import { fileStemFromPath } from '~~/shared/admin/locales'
import { listDrafts, parseDraftFrontmatter } from './content-drafts'
import { listPublishedPaths, readPublished } from './content-source'

export async function listCollectionDocuments(collection: ContentCollection) {
  const [published, drafts] = await Promise.all([
    listPublishedPaths(collection),
    listDrafts(collection),
  ])
  const draftByPath = new Map(drafts.map(draft => [draft.path, draft]))
  const paths = [...new Set([...published, ...drafts.map(draft => draft.path)])].sort()

  return Promise.all(paths.map(async (path) => {
    const draft = draftByPath.get(path)
    let frontmatter: Record<string, unknown>
    let body: string
    if (draft) {
      try {
        frontmatter = parseDraftFrontmatter(draft.frontmatter)
      }
      catch {
        frontmatter = {}
      }
      body = draft.body
    }
    else {
      const document = await readPublished(path)
      frontmatter = document?.frontmatter ?? {}
      body = document?.body ?? ''
    }
    const title = displayTitle(frontmatter, path, body)
    let image = illustrationFromFrontmatter(frontmatter)
    let slug = contentSlug(frontmatter, '')
    if (draft && (!image || !slug)) {
      const document = await readPublished(path)
      const publishedFrontmatter = document?.frontmatter ?? {}
      if (!image) {
        image = illustrationFromFrontmatter(publishedFrontmatter)
      }
      if (!slug) {
        slug = contentSlug(publishedFrontmatter, '')
      }
    }
    const description = typeof frontmatter.description === 'string' ? frontmatter.description.trim() : ''
    return {
      path,
      title,
      description,
      image,
      slug: slug || fileStemFromPath(collection, path),
      hasDraft: Boolean(draft),
      hasPublished: published.includes(path),
    }
  }))
}

import { isContentCollection } from '~~/shared/admin/collections'
import { contentSlug, displayTitle, illustrationFromFrontmatter } from '~~/shared/admin/document'
import { fileStemFromPath, groupByLocale } from '~~/shared/admin/locales'
import { listDrafts, parseDraftFrontmatter } from '../../utils/content-drafts'
import { listPublishedPaths, readPublished } from '../../utils/content-source'
import { publishState } from '../../utils/github-publish'

export default defineEventHandler(async (event) => {
  const collection = String(getQuery(event).collection ?? '')
  if (!isContentCollection(collection)) {
    throw createError({ statusCode: 400, statusMessage: 'collection' })
  }

  const [published, drafts] = await Promise.all([
    listPublishedPaths(collection),
    listDrafts(collection),
  ])
  const draftByPath = new Map(drafts.map(draft => [draft.path, draft]))
  const paths = [...new Set([...published, ...drafts.map(draft => draft.path)])].sort()

  const versions = await Promise.all(paths.map(async (path) => {
    const draft = draftByPath.get(path)
    let frontmatter: Record<string, unknown> = {}
    let body = ''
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

  return {
    collection,
    entries: groupByLocale(collection, versions),
    publish: publishState(),
  }
})

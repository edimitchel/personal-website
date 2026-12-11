import { parseContentPath } from '~~/shared/admin/paths'
import { selectLiveMarkdown } from '~~/shared/site/live-content'
import { parseDraftFrontmatter, readDraft, readPublishedCopy } from '../utils/content-drafts'
import { isSiteAdmin, previewEnabled } from '../utils/site-admin'

export default defineEventHandler(async (event) => {
  const path = String(getQuery(event).path ?? '')
  const collection = path.split('/')[0] ?? ''
  const target = parseContentPath(collection, path)
  if (!target.ok) {
    throw createError({ statusCode: 400, statusMessage: 'path' })
  }

  const admin = await isSiteAdmin(event)
  const preview = previewEnabled(event)
  if (!admin || !preview) {
    return selectLiveMarkdown({ admin, preview, draft: null, published: null })
  }

  const draftRow = await readDraft(target.collection, target.path)
  const publishedRow = draftRow ? null : await readPublishedCopy(target.collection, target.path)
  const toCopy = (row: { status: string, frontmatter: string, body: string } | null) => {
    if (!row || (row.status !== 'draft' && row.status !== 'published')) {
      return null
    }
    return {
      status: row.status,
      frontmatter: parseDraftFrontmatter(row.frontmatter),
      body: row.body,
    }
  }

  return selectLiveMarkdown({
    admin,
    preview,
    draft: toCopy(draftRow),
    published: toCopy(publishedRow),
  })
})

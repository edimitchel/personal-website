import { withoutPageTitle } from '~~/shared/admin/heading'
import { parseContentPath } from '~~/shared/admin/paths'
import { selectLiveMarkdown, type LiveCopy } from '~~/shared/site/live-content'
import { parseDraftFrontmatter, readDraft, readPublishedCopy } from '../utils/content-drafts'
import { resolveRouteFile } from '../utils/content-source'
import { isSiteAdmin, previewEnabled } from '../utils/site-admin'

export default defineEventHandler(async (event) => {
  const routeQuery = String(getQuery(event).route ?? '')
  const path = routeQuery
    ? await resolveRouteFile(routeQuery) ?? ''
    : String(getQuery(event).path ?? '')
  if (!path) {
    return { source: 'file' as const, markdown: null, frontmatter: null }
  }
  const collection = path.split('/')[0] ?? ''
  const target = parseContentPath(collection, path)
  if (!target.ok) {
    throw createError({ statusCode: 400, statusMessage: 'path' })
  }

  const admin = await isSiteAdmin(event)
  const preview = previewEnabled(event)
  if (!admin || !preview) {
    return { source: 'file' as const, markdown: null, frontmatter: null }
  }

  const draftRow = await readDraft(target.collection, target.path)
  const publishedRow = draftRow ? null : await readPublishedCopy(target.collection, target.path)
  const toCopy = (row: { status: string, frontmatter: string, body: string } | null): LiveCopy | null => {
    if (!row || (row.status !== 'draft' && row.status !== 'published')) {
      return null
    }
    return {
      status: row.status,
      frontmatter: parseDraftFrontmatter(row.frontmatter),
      body: row.body,
    }
  }
  const draft = toCopy(draftRow)
  const published = toCopy(publishedRow)
  const selected = selectLiveMarkdown({ admin, preview, draft, published })
  const row = selected.source === 'draft' ? draft : selected.source === 'published' ? published : null
  const title = String(row?.frontmatter.title ?? '')
  const markdown = row?.body && target.collection === 'articles'
    ? withoutPageTitle(row.body, title)
    : row?.body ?? null

  return {
    source: selected.source,
    markdown,
    frontmatter: row?.frontmatter ?? null,
  }
})

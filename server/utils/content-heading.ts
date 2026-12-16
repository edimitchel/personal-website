import { articleDocument, ensureHeading, inspectHeading, withoutPageTitle } from '~~/shared/admin/heading'

export async function prepareDraftContent(body: string, frontmatter: Record<string, unknown>, collection = '') {
  const heading = await inspectHeading(body)
  const recorded = String(frontmatter.title ?? '').trim()
  const article = collection === 'articles'
    ? articleDocument(recorded, body, heading)
    : null
  const title = article ? article.title : heading.title || heading.later || recorded
  if (!title) {
    throw createError({ statusCode: 422, statusMessage: 'missing-h1' })
  }

  return {
    title,
    body: article ? withoutPageTitle(article.body, title) : await ensureHeading(body, title),
    frontmatter: {
      ...frontmatter,
      title,
    },
  }
}

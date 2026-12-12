import { z } from 'zod'
import { readContentTarget } from '../../utils/admin-request'
import { parseDraftFrontmatter, readDraft, savePublishedCopy } from '../../utils/content-drafts'
import { getLocales, stemOf } from '../../utils/content-locales'
import { writeContentMarkdown } from '../../utils/content-source'
import { publishToGithub } from '../../utils/github-publish'

const publishBody = z.object({
  collection: z.string(),
  path: z.string(),
})

export default defineEventHandler(async (event) => {
  const parsed = publishBody.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'path' })
  }

  const target = readContentTarget(parsed.data.collection, parsed.data.path)
  const draft = await readDraft(target.collection, target.path)
  if (!draft) {
    throw createError({ statusCode: 409, statusMessage: 'no-draft' })
  }

  const frontmatter = parseDraftFrontmatter(draft.frontmatter)
  const locales = await getLocales(target.collection, stemOf(target.collection, target.path))
  const current = locales.locales.find(locale => locale.path === target.path)
  if (current && current.state !== 'source' && locales.sourceHash) {
    frontmatter._i18nSourceHash = locales.sourceHash
  }

  const markdown = writeContentMarkdown(frontmatter, draft.body)
  const committed = await publishToGithub(target.path, markdown)
  const published = await savePublishedCopy({
    collection: target.collection,
    path: target.path,
    frontmatter,
    body: draft.body,
  })

  return {
    published: true,
    path: target.path,
    branch: committed.branch,
    pull: committed.pull,
    updatedAt: published.updatedAt,
  }
})

import { isContentCollection } from '~~/shared/admin/collections'
import { groupByLocale } from '~~/shared/admin/locales'
import { listCollectionDocuments } from '../../utils/content-catalog'
import { publishState } from '../../utils/github-publish'

export default defineEventHandler(async (event) => {
  const collection = String(getQuery(event).collection ?? '')
  if (!isContentCollection(collection)) {
    throw createError({ statusCode: 400, statusMessage: 'collection' })
  }

  const versions = await listCollectionDocuments(collection)
  return {
    collection,
    entries: groupByLocale(collection, versions),
    publish: publishState(),
  }
})

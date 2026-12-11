import { isAdminApiPath } from '~~/shared/admin/paths'
import { isSiteAdmin } from '../utils/site-admin'

export default defineEventHandler(async (event) => {
  if (!isAdminApiPath(event.path)) {
    return
  }
  await requireUserSession(event)
  if (!await isSiteAdmin(event)) {
    throw createError({ statusCode: 403, statusMessage: 'admin' })
  }
})

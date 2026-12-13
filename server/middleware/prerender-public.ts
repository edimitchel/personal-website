import { prerenderPublicBody } from '~~/shared/site/prerender-public'

export default defineEventHandler((event) => {
  if (!import.meta.prerender) {
    return
  }
  return prerenderPublicBody(event.path)
})

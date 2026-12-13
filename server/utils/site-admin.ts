import type { H3Event } from 'h3'
import { sessionIsAdmin } from '~~/shared/admin/auth'

export async function isSiteAdmin(event: H3Event) {
  if (import.meta.prerender) {
    return false
  }
  const session = await getUserSession(event)
  const allowed = String(useRuntimeConfig(event).adminEmail ?? '')
  return sessionIsAdmin(session?.user?.email, allowed)
}

export function previewEnabled(event: H3Event) {
  return getCookie(event, 'site-preview') === '1'
}

import type { H3Event } from 'h3'
import { sessionIsAdmin } from '~~/shared/admin/auth'
import { siteEditorCookie } from '~~/shared/site/editor'

export async function isSiteAdmin(event: H3Event) {
  if (import.meta.prerender) {
    return false
  }
  const session = await getUserSession(event)
  const allowed = String(useRuntimeConfig(event).adminEmail ?? '')
  const admin = sessionIsAdmin(session?.user?.email, allowed)
  if (admin && getCookie(event, siteEditorCookie) !== '1') {
    setCookie(event, siteEditorCookie, '1', {
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
      maxAge: 60 * 60 * 24 * 400,
    })
  }
  return admin
}

export function previewEnabled(event: H3Event) {
  return getCookie(event, 'site-preview') === '1'
}

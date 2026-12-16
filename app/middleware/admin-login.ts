import { safeRedirect } from '~~/shared/admin/redirect'

export default defineNuxtRouteMiddleware(async (to) => {
  const { loggedIn, fetchSession } = useUserSession()
  if (!loggedIn.value) {
    const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined
    await fetchSession({ headers })
  }
  if (!loggedIn.value) {
    return
  }
  const redirect = Array.isArray(to.query.redirect) ? to.query.redirect[0] : to.query.redirect
  return navigateTo(safeRedirect(redirect))
})

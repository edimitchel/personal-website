export default defineNuxtRouteMiddleware((to) => {
  const admin = to.path === '/admin' || to.path.startsWith('/admin/') || to.path.startsWith('/en/admin')
  if (admin) {
    to.meta.pageTransition = false
    to.meta.layoutTransition = false
  }

  if (import.meta.server || !document.startViewTransition) {
    return
  }

  to.meta.pageTransition = false
  to.meta.layoutTransition = false
})

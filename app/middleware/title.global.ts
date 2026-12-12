export default defineNuxtRouteMiddleware((to) => {
  const store = layoutStore()
  const appConfigTitle = useAppConfig().information?.title

  store.withEmoji = store.withEmoji ?? false
  store.messages = []
  store.notTranslated = false
  store.color = undefined

  // Project pages set their own header title. Articles keep the site name:
  // their title is the page heading, not a second header.
  const isProjectDetail = /^\/(?:en\/)?projects\/[^/]+\/?$/.test(to.path)
  if (!isProjectDetail) {
    store.title = appConfigTitle!
    store.setDefaultHeaderImage()
  }
})

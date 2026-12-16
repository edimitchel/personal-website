type ContentOgImage = {
  url?: string
  component?: string
  props?: Record<string, unknown>
}

type PageOgProps = {
  title?: string
  description?: string
  headline?: string
  image?: string
}

export function defineContentOgImageFrom(content: object | null | undefined) {
  if (!content || !('ogImage' in content) || !content.ogImage || typeof content.ogImage !== 'object') {
    return
  }
  defineContentOgImage(content.ogImage as ContentOgImage)
}

export function defineContentOgImage(og?: ContentOgImage) {
  if (!og)
    return

  defineOgImage(
    (og.component || 'Page') as 'Page',
    (og.props ?? {}) as PageOgProps,
    og.url ? { url: og.url } : undefined,
  )
}

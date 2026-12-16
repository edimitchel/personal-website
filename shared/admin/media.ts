const IMAGE_EXTENSION = /\.(png|jpe?g|webp|gif|svg|avif)$/i

const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'image/avif': '.avif',
}

export type MediaItem = {
  src: string
  name: string
}

function safePath(pathname: string) {
  const normalized = pathname.replaceAll('\\', '/').replace(/^\/+/, '')
  if (!normalized || normalized.split('/').some(part => !part || part === '.' || part === '..')) {
    return ''
  }
  return normalized
}

export function localImageSrc(relativePath: string) {
  const normalized = safePath(relativePath)
  if (!normalized.startsWith('images/') || !IMAGE_EXTENSION.test(normalized)) {
    return ''
  }
  return `/${normalized}`
}

export function uploadedImageSrc(pathname: string) {
  const normalized = safePath(pathname)
  if (!normalized.startsWith('images/') || !IMAGE_EXTENSION.test(normalized)) {
    return ''
  }
  return `/media/${normalized}`
}

export function mediaName(src: string) {
  const path = (src.split('?')[0] ?? src).split('#')[0] ?? src
  const leaf = path.split('/').pop() || src
  try {
    return decodeURIComponent(leaf)
  }
  catch {
    return leaf
  }
}

export function mediaAlt(src: string) {
  const base = mediaName(src).replace(/\.[^.]+$/, '')
  const stripped = base.replace(/^\d{10,}-/, '')
  return stripped.replace(/[-_]+/g, ' ').trim() || base
}

export function mediaPreview(src: string) {
  const value = src.trim()
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) {
    return value
  }
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return value
    }
  }
  catch {
    return ''
  }
  return ''
}

export function imageObjectName(filename: string, contentType = '') {
  const leaf = filename.split(/[/\\]/).pop() || 'image'
  let cleaned = leaf.replace(/[^\w.-]+/g, '-').replace(/^\.+/, '').replace(/-+/g, '-').replace(/^-+|-+$/g, '')
  if (!cleaned) {
    cleaned = 'image'
  }
  if (!IMAGE_EXTENSION.test(cleaned)) {
    cleaned += EXTENSION_BY_TYPE[contentType.toLowerCase()] ?? ''
  }
  return cleaned
}

export function toMediaItem(src: string): MediaItem {
  return { src, name: mediaName(src) }
}

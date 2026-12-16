import { blob } from '@nuxthub/blob'

export default defineEventHandler((event) => {
  const raw = getRouterParam(event, 'path') ?? ''
  const pathname = decodeURIComponent(Array.isArray(raw) ? raw.join('/') : raw).replace(/^\/+/, '')
  if (!pathname || pathname.split('/').includes('..')) {
    throw createError({ statusCode: 400, statusMessage: 'path' })
  }
  return blob.serve(event, pathname)
})

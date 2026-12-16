import { blob, ensureBlob } from '@nuxthub/blob'
import { imageObjectName, uploadedImageSrc } from '~~/shared/admin/media'

export default defineEventHandler(async (event) => {
  const parts = await readMultipartFormData(event)
  const file = parts?.find(part => part.name === 'file' && part.data?.length)
  if (!file) {
    throw createError({ statusCode: 400, statusMessage: 'file' })
  }

  const type = file.type || 'application/octet-stream'
  const bytes = Uint8Array.from(file.data)
  const body = new Blob([bytes], { type })
  ensureBlob(body, { maxSize: '8MB', types: ['image'] })

  const name = imageObjectName(file.filename || 'image', type)
  const pathname = `images/${Date.now()}-${name}`
  const path = uploadedImageSrc(pathname)
  if (!path) {
    throw createError({ statusCode: 422, statusMessage: 'file' })
  }
  await blob.put(pathname, bytes, { contentType: type })

  return { path }
})

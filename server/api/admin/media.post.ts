import { blob, ensureBlob } from '@nuxthub/blob'

export default defineEventHandler(async (event) => {
  const parts = await readMultipartFormData(event)
  const file = parts?.find(part => part.name === 'file' && part.data?.length)
  if (!file) {
    throw createError({ statusCode: 400, statusMessage: 'file' })
  }

  const bytes = Uint8Array.from(file.data)
  const body = new Blob([bytes], { type: file.type || 'application/octet-stream' })
  ensureBlob(body, { maxSize: '8MB', types: ['image'] })

  const name = (file.filename || 'image').replace(/[^\w.-]+/g, '-').replace(/^\.+/, '') || 'image'
  const pathname = `images/${Date.now()}-${name}`
  await blob.put(pathname, bytes, { contentType: file.type || body.type })

  return { path: `/media/${pathname}` }
})

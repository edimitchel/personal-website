import { blob } from '@nuxthub/blob'
import { toMediaItem, uploadedImageSrc } from '~~/shared/admin/media'
import { listLocalImages } from './local-images'

export async function listUploadedImages() {
  const found: string[] = []
  let cursor: string | undefined
  try {
    for (let page = 0; page < 20; page++) {
      const result = await blob.list({ prefix: 'images/', limit: 1000, cursor })
      for (const item of result.blobs) {
        const src = uploadedImageSrc(item.pathname)
        if (src) {
          found.push(src)
        }
      }
      if (!result.hasMore || !result.cursor || result.cursor === cursor) {
        break
      }
      cursor = result.cursor
    }
  }
  catch {
    return []
  }
  return found.sort((left, right) => right.localeCompare(left, 'fr'))
}

export async function mediaCatalog() {
  const [local, uploaded] = await Promise.all([
    listLocalImages(),
    listUploadedImages(),
  ])
  return {
    local: local.map(toMediaItem),
    uploaded: uploaded.map(toMediaItem),
  }
}

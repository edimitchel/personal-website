import { readdir } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import { localImageSrc } from '~~/shared/admin/media'

const publicRoot = resolve(process.cwd(), 'public')

async function walk(dir: string, found: string[]) {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.isSymbolicLink()) {
      continue
    }
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      await walk(full, found)
      continue
    }
    if (!entry.isFile()) {
      continue
    }
    const src = localImageSrc(relative(publicRoot, full).split(sep).join('/'))
    if (src) {
      found.push(src)
    }
  }
}

export async function listLocalImages() {
  if (import.meta.dev) {
    try {
      const found: string[] = []
      await walk(join(publicRoot, 'images'), found)
      return found.sort((left, right) => left.localeCompare(right, 'fr'))
    }
    catch {
      // Dev without the public directory falls back to the build catalog.
    }
  }
  const stored = await useStorage('assets:server').getItem('local-images.json')
  const parsed = typeof stored === 'string' ? JSON.parse(stored) as unknown : stored
  if (!Array.isArray(parsed)) {
    return []
  }
  return parsed.filter((item): item is string => typeof item === 'string' && item.startsWith('/images/'))
}

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { localImageSrc } from '../shared/admin/media'

const manifestFile = join(process.cwd(), 'server/assets/local-images.json')

export function collectLocalImagePaths(publicRoot = join(process.cwd(), 'public')) {
  const found: string[] = []

  const walk = (dir: string) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    }
    catch {
      return
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) {
        continue
      }
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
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

  walk(join(publicRoot, 'images'))
  return found.sort((left, right) => left.localeCompare(right, 'fr'))
}

export function writeLocalImageManifest() {
  const paths = collectLocalImagePaths()
  const body = `${JSON.stringify(paths, null, 2)}\n`
  let current = ''
  try {
    current = readFileSync(manifestFile, 'utf8')
  }
  catch (error) {
    const missing = !!error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'
    if (!missing) {
      throw error
    }
  }
  if (current !== body) {
    mkdirSync(join(manifestFile, '..'), { recursive: true })
    writeFileSync(manifestFile, body)
  }
  return paths
}

if (process.argv[1]?.endsWith('local-image-manifest.ts')) {
  const paths = writeLocalImageManifest()
  console.log(paths.length)
}

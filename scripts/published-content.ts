import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const catalogFile = join(process.cwd(), 'server/assets/published-content.json')

export function collectPublishedContent(contentRoot = join(process.cwd(), 'content')) {
  const files: Record<string, string> = {}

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
      if (!entry.isFile() || !entry.name.endsWith('.md')) {
        continue
      }
      const path = relative(contentRoot, full).split(sep).join('/')
      if (!path || path.includes('..') || path.startsWith('/')) {
        continue
      }
      files[path] = readFileSync(full, 'utf8')
    }
  }

  walk(contentRoot)
  return Object.fromEntries(Object.keys(files).sort().map(path => [path, files[path]]))
}

export function writePublishedContent() {
  const files = collectPublishedContent()
  const body = `${JSON.stringify(files)}\n`
  mkdirSync(join(catalogFile, '..'), { recursive: true })
  let current = ''
  try {
    current = readFileSync(catalogFile, 'utf8')
  }
  catch (error) {
    const missing = !!error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'
    if (!missing) {
      throw error
    }
  }
  if (current !== body) {
    writeFileSync(catalogFile, body)
  }
  return Object.keys(files)
}

if (process.argv[1]?.endsWith('published-content.ts')) {
  console.log(writePublishedContent().length)
}

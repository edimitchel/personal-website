import { readdir, readFile } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import matter from 'gray-matter'
import type { ContentCollection } from '~~/shared/admin/collections'
import { normalizeFrontmatter } from '~~/shared/admin/document'
import { matchContentFile, routeContentPath } from '~~/shared/site/route-content'

const contentRoot = resolve(process.cwd(), 'content')
let localContent: Promise<boolean> | undefined
let bundledContent: Promise<Map<string, string>> | undefined

function absoluteContentFile(relativePath: string) {
  const full = resolve(contentRoot, relativePath)
  if (full !== contentRoot && !full.startsWith(`${contentRoot}${sep}`)) {
    throw createError({ statusCode: 400, statusMessage: 'path' })
  }
  return full
}

function isMissingFile(error: unknown) {
  return !!error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'
}

function hasLocalContent() {
  if (!import.meta.dev) {
    return Promise.resolve(false)
  }
  localContent ??= (async () => {
    try {
      await readdir(contentRoot)
      return true
    }
    catch {
      return false
    }
  })()
  return localContent
}

async function bundledFiles() {
  bundledContent ??= loadBundledContent()
  return bundledContent
}

async function loadBundledContent() {
  const files = new Map<string, string>()
  try {
    const stored = await useStorage('assets:server').getItem('published-content.json')
    const parsed = typeof stored === 'string' ? JSON.parse(stored) as unknown : stored
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return files
    }
    for (const [path, text] of Object.entries(parsed)) {
      if (typeof text !== 'string' || !path || path.includes('..') || path.startsWith('/') || path.includes('\\')) {
        continue
      }
      files.set(path, text)
    }
  }
  catch (error) {
    console.error('[admin] published catalog', error instanceof Error ? error.message : error)
  }
  return files
}

function pathsIn(files: Map<string, string>, collection: ContentCollection) {
  return [...files.keys()].filter(path => path.startsWith(`${collection}/`)).sort()
}

export async function listPublishedPaths(collection: ContentCollection) {
  if (!await hasLocalContent()) {
    return pathsIn(await bundledFiles(), collection)
  }
  const root = join(contentRoot, collection)
  try {
    await readdir(root)
  }
  catch (error) {
    if (isMissingFile(error)) {
      return []
    }
    console.error('[admin] content list', error instanceof Error ? error.message : error)
    return []
  }

  const files: string[] = []

  async function walk(current: string) {
    let entries
    try {
      entries = await readdir(current, { withFileTypes: true })
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return
      }
      throw error
    }
    for (const entry of entries) {
      const next = join(current, entry.name)
      if (entry.isDirectory()) {
        await walk(next)
      }
      else if (entry.isFile() && entry.name.endsWith('.md')) {
        files.push(relative(contentRoot, next).split(sep).join('/'))
      }
    }
  }

  try {
    await walk(join(contentRoot, collection))
  }
  catch (error) {
    console.error('[admin] content list', error instanceof Error ? error.message : error)
    return []
  }
  return files.sort()
}

export async function resolveRouteFile(routePath: string) {
  const guessed = routeContentPath(routePath)
  if (!guessed) {
    return null
  }
  const collection = guessed.split('/')[0]
  if (collection !== 'articles' && collection !== 'projects' && collection !== 'pages') {
    return guessed
  }
  const existing = await readRawContent(guessed)
  if (existing) {
    return guessed
  }
  const files = []
  for (const path of await listPublishedPaths(collection)) {
    const raw = await readRawContent(path)
    if (!raw) {
      continue
    }
    files.push({ path, slug: readContentMarkdown(raw).frontmatter.slug })
  }
  return matchContentFile({ guessed, guessedExists: false, files })
}

export function readContentMarkdown(raw: string) {
  const parsed = matter(raw)
  return {
    frontmatter: normalizeFrontmatter(parsed.data) as Record<string, unknown>,
    body: parsed.content.replace(/^\n/, ''),
  }
}

export function writeContentMarkdown(frontmatter: Record<string, unknown>, body: string) {
  const cleaned = Object.fromEntries(
    Object.entries(frontmatter).filter(([, value]) => value !== undefined),
  )
  if (!Object.keys(cleaned).length) {
    return body.endsWith('\n') ? body : `${body}\n`
  }
  return matter.stringify(body, cleaned)
}

export async function readRawContent(relativePath: string) {
  if (!await hasLocalContent()) {
    return (await bundledFiles()).get(relativePath) ?? null
  }
  try {
    return await readFile(absoluteContentFile(relativePath), 'utf8')
  }
  catch (error) {
    if (isMissingFile(error)) {
      return null
    }
    console.error('[admin] content file', error instanceof Error ? error.message : error)
    return null
  }
}

export async function readPublished(relativePath: string) {
  const raw = await readRawContent(relativePath)
  if (raw === null) {
    return null
  }
  try {
    return readContentMarkdown(raw)
  }
  catch {
    return { frontmatter: {}, body: '' }
  }
}

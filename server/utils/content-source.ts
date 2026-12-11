import { readdir, readFile } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import matter from 'gray-matter'
import type { ContentCollection } from '~~/shared/admin/collections'
import { normalizeFrontmatter } from '~~/shared/admin/document'
import { matchContentFile, pathsFromGithubTree, routeContentPath } from '~~/shared/site/route-content'

const contentRoot = resolve(process.cwd(), 'content')

function absoluteContentFile(relativePath: string) {
  const full = resolve(contentRoot, relativePath)
  if (full !== contentRoot && !full.startsWith(`${contentRoot}${sep}`)) {
    throw createError({ statusCode: 400, statusMessage: 'path' })
  }
  return full
}

async function listPublishedPathsFromGithub(collection: ContentCollection) {
  const config = useRuntimeConfig()
  const token = String(config.githubToken ?? '')
  if (!token) {
    return []
  }
  const owner = String(config.github.owner ?? '')
  const repo = String(config.github.repo ?? '')
  const result = await $fetch.raw(`https://api.github.com/repos/${owner}/${repo}/git/trees/main`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'personal-website-admin',
    },
    query: { recursive: '1' },
    timeout: 15_000,
    ignoreResponseError: true,
  })
  if (result.status !== 200) {
    throw createError({ statusCode: 502, statusMessage: 'github-read-failed' })
  }
  const data = result._data as { tree?: { path?: string, type?: string }[] }
  return pathsFromGithubTree(collection, data.tree ?? [])
}

export async function listPublishedPaths(collection: ContentCollection) {
  const root = join(contentRoot, collection)
  try {
    await readdir(root)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return listPublishedPathsFromGithub(collection)
    }
    throw error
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

  await walk(join(contentRoot, collection))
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
  try {
    return await readFile(absoluteContentFile(relativePath), 'utf8')
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null
    }
    throw error
  }
}

export async function readPublished(relativePath: string) {
  try {
    const raw = await readRawContent(relativePath)
    return raw === null ? null : readContentMarkdown(raw)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null
    }
    throw error
  }
}

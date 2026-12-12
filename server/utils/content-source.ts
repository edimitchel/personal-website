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

function githubHeaders() {
  const config = useRuntimeConfig()
  const token = String(config.githubToken || process.env.NUXT_GITHUB_TOKEN || '')
  return {
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'personal-website-admin',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function githubRepo() {
  const config = useRuntimeConfig()
  return {
    owner: String(config.github.owner ?? ''),
    repo: String(config.github.repo ?? ''),
  }
}

let githubTree: Promise<{ path?: string, type?: string }[]> | undefined

function loadGithubTree() {
  githubTree ??= fetchGithubTree().catch((error) => {
    githubTree = undefined
    throw error
  })
  return githubTree
}

async function fetchGithubTree() {
  const { owner, repo } = githubRepo()
  const result = await $fetch.raw(`https://api.github.com/repos/${owner}/${repo}/git/trees/main`, {
    headers: githubHeaders(),
    query: { recursive: '1' },
    timeout: 15_000,
    ignoreResponseError: true,
  })
  if (result.status !== 200) {
    throw createError({ statusCode: 502, statusMessage: 'github-read-failed' })
  }
  const data = result._data as { tree?: { path?: string, type?: string }[] }
  return data.tree ?? []
}

async function listPublishedPathsFromGithub(collection: ContentCollection) {
  return pathsFromGithubTree(collection, await loadGithubTree())
}

async function readRawContentFromGithub(relativePath: string) {
  const { owner, repo } = githubRepo()
  const result = await $fetch.raw(`https://api.github.com/repos/${owner}/${repo}/contents/content/${relativePath}`, {
    headers: githubHeaders(),
    query: { ref: 'main' },
    timeout: 15_000,
    ignoreResponseError: true,
  })
  if (result.status === 404) {
    return null
  }
  if (result.status !== 200) {
    throw createError({ statusCode: 502, statusMessage: 'github-read-failed' })
  }
  const data = result._data as { content?: string, encoding?: string }
  if (data.encoding !== 'base64' || typeof data.content !== 'string') {
    return null
  }
  return Buffer.from(data.content, 'base64').toString('utf8')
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
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error
    }
    try {
      await readdir(contentRoot)
      return null
    }
    catch (rootError) {
      if ((rootError as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw rootError
      }
    }
    return readRawContentFromGithub(relativePath)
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

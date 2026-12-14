import { $fetch } from 'ofetch'
import type { ContentCollection } from '~~/shared/admin/collections'
import { filesFromCollectionEntries, githubEnvelopeEntries } from '~~/shared/admin/github-content'
import { pathsFromGithubTree } from '~~/shared/site/route-content'

const freshFor = 60_000
const stored = new Map<ContentCollection, { at: number, files: Map<string, string> }>()
const pending = new Map<ContentCollection, Promise<Map<string, string>>>()
let treeRequest: { at: number, pending: Promise<{ path?: string, type?: string }[]> } | undefined

const collectionQuery = `query ($owner: String!, $name: String!, $expression: String!) {
  repository(owner: $owner, name: $name) {
    object(expression: $expression) {
      ... on Tree {
        entries {
          name
          type
          object {
            ... on Blob { text }
            ... on Tree {
              entries {
                name
                type
                object {
                  ... on Blob { text }
                  ... on Tree {
                    entries {
                      name
                      type
                      object { ... on Blob { text } }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}`

function githubReadFailed(githubStatus = 0, rateLimited = false) {
  return Object.assign(createError({ statusCode: 502, statusMessage: 'github-read-failed' }), {
    githubStatus,
    rateLimited,
  })
}

function isGithubRead(error: unknown) {
  return !!error && typeof error === 'object' && 'statusMessage' in error && error.statusMessage === 'github-read-failed'
}

function githubStatusOf(error: unknown) {
  if (error && typeof error === 'object' && 'githubStatus' in error && typeof error.githubStatus === 'number') {
    return error.githubStatus
  }
  return 0
}

function isRateLimited(error: unknown) {
  return !!error && typeof error === 'object' && 'rateLimited' in error && error.rateLimited === true
}

function githubConfig() {
  const config = useRuntimeConfig()
  return {
    owner: String(config.github.owner ?? ''),
    repo: String(config.github.repo ?? ''),
    token: String(config.githubToken || process.env.NUXT_GITHUB_TOKEN || '').trim(),
  }
}

function githubHeaders(token: string) {
  return {
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'personal-website-admin',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function rateLimitedBody(data: unknown) {
  const text = JSON.stringify(data ?? '')
  return text.includes('rate limit') || text.includes('RATE_LIMITED')
}

function retryableStatus(status: number, data: unknown) {
  if (status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true
  }
  return status === 403 && rateLimitedBody(data)
}

function wait(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function githubRequest(url: string, init: {
  method?: 'GET' | 'POST'
  token: string
  query?: Record<string, string>
  body?: unknown
}) {
  let lastStatus = 0
  let lastData: unknown
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const result = await $fetch.raw(url, {
        method: init.method ?? 'GET',
        headers: githubHeaders(init.token),
        query: init.query,
        body: init.body as Record<string, unknown> | undefined,
        timeout: 12_000,
        ignoreResponseError: true,
      })
      lastStatus = result.status
      lastData = result._data
      if (attempt === 0 && retryableStatus(result.status, result._data)) {
        await wait(400)
        continue
      }
      return result
    }
    catch {
      if (attempt === 0) {
        await wait(400)
        continue
      }
      throw githubReadFailed(lastStatus, rateLimitedBody(lastData))
    }
  }
  throw githubReadFailed(lastStatus, rateLimitedBody(lastData))
}

function decodeBase64(value: string) {
  const normalized = value.replace(/\n/g, '')
  const bytes = Uint8Array.from(atob(normalized), char => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

async function graphqlSnapshot(collection: ContentCollection, token: string) {
  const { owner, repo } = githubConfig()
  const result = await githubRequest('https://api.github.com/graphql', {
    method: 'POST',
    token,
    body: {
      query: collectionQuery,
      variables: {
        owner,
        name: repo,
        expression: `main:content/${collection}`,
      },
    },
  })
  if (result.status !== 200) {
    throw githubReadFailed(result.status, rateLimitedBody(result._data))
  }
  const entries = githubEnvelopeEntries(result._data)
  if (!entries) {
    throw githubReadFailed(result.status, rateLimitedBody(result._data))
  }
  return new Map(filesFromCollectionEntries(collection, entries).map(file => [file.path, file.text]))
}

async function readBlob(relativePath: string, token: string) {
  const { owner, repo } = githubConfig()
  const result = await githubRequest(`https://api.github.com/repos/${owner}/${repo}/contents/content/${relativePath}`, {
    token,
    query: { ref: 'main' },
  })
  if (result.status === 404) {
    return null
  }
  if (result.status !== 200) {
    throw githubReadFailed(result.status, rateLimitedBody(result._data))
  }
  const data = result._data as { content?: string, encoding?: string }
  if (data.encoding !== 'base64' || typeof data.content !== 'string') {
    return null
  }
  return decodeBase64(data.content)
}

async function mainTree(token: string) {
  if (treeRequest && Date.now() - treeRequest.at < freshFor) {
    return treeRequest.pending
  }
  const { owner, repo } = githubConfig()
  const request = githubRequest(`https://api.github.com/repos/${owner}/${repo}/git/trees/main`, {
    token,
    query: { recursive: '1' },
  }).then((result) => {
    if (result.status !== 200) {
      throw githubReadFailed(result.status, rateLimitedBody(result._data))
    }
    const data = result._data as { tree?: { path?: string, type?: string }[] }
    return data.tree ?? []
  }).catch((error: unknown) => {
    if (treeRequest?.pending === request) {
      treeRequest = undefined
    }
    throw error
  })
  treeRequest = { at: Date.now(), pending: request }
  return request
}

async function restSnapshot(collection: ContentCollection, token: string) {
  const paths = pathsFromGithubTree(collection, await mainTree(token))
  const files = new Map<string, string>()
  const queue = [...paths]
  const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
    while (queue.length) {
      const path = queue.shift()
      if (!path) {
        return
      }
      const raw = await readBlob(path, token)
      if (raw !== null) {
        files.set(path, raw)
      }
    }
  })
  await Promise.all(workers)
  return files
}

async function fetchPublishedMarkdown(collection: ContentCollection) {
  const { owner, repo, token } = githubConfig()
  if (!owner || !repo) {
    throw githubReadFailed()
  }
  if (token) {
    try {
      return await graphqlSnapshot(collection, token)
    }
    catch (error) {
      const status = githubStatusOf(error)
      if (!isGithubRead(error) || isRateLimited(error) || (status !== 401 && status !== 403)) {
        throw error
      }
    }
  }
  return restSnapshot(collection, token)
}

export async function loadPublishedMarkdown(collection: ContentCollection) {
  const hit = stored.get(collection)
  if (hit && Date.now() - hit.at < freshFor) {
    return hit.files
  }
  const current = pending.get(collection)
  if (current) {
    return current
  }
  const request = fetchPublishedMarkdown(collection).then((files) => {
    stored.set(collection, { at: Date.now(), files })
    pending.delete(collection)
    return files
  }).catch((error: unknown) => {
    pending.delete(collection)
    if (hit) {
      return hit.files
    }
    throw error
  })
  pending.set(collection, request)
  return request
}

export type GithubReply = {
  status: number
  data: unknown
}

export type GithubCaller = (input: {
  method: 'GET' | 'PUT' | 'POST'
  path: string
  query?: Record<string, string>
  body?: unknown
}) => Promise<GithubReply>

export class GithubPublishError extends Error {
  constructor(readonly code: 'github-read-failed' | 'github-write-failed') {
    super(code)
  }
}

function encoded(path: string) {
  return path.split('/').map(segment => encodeURIComponent(segment)).join('/')
}

function shaOf(data: unknown) {
  if (!data || typeof data !== 'object') {
    return undefined
  }
  if ('sha' in data && typeof data.sha === 'string') {
    return data.sha
  }
  if ('object' in data && data.object && typeof data.object === 'object' && 'sha' in data.object && typeof data.object.sha === 'string') {
    return data.object.sha
  }
  return undefined
}

function pullAlreadyExists(data: unknown) {
  return JSON.stringify(data).includes('A pull request already exists')
}

async function ensureBranch(input: {
  owner: string
  repo: string
  branch: string
  base: string
}, call: GithubCaller) {
  const existing = await call({
    method: 'GET',
    path: `/repos/${input.owner}/${input.repo}/git/ref/heads/${encoded(input.branch)}`,
  })
  if (existing.status === 200) {
    return
  }
  if (existing.status !== 404) {
    throw new GithubPublishError('github-read-failed')
  }
  const base = await call({
    method: 'GET',
    path: `/repos/${input.owner}/${input.repo}/git/ref/heads/${encoded(input.base)}`,
  })
  const sha = shaOf(base.data)
  if (base.status !== 200 || !sha) {
    throw new GithubPublishError('github-read-failed')
  }
  const created = await call({
    method: 'POST',
    path: `/repos/${input.owner}/${input.repo}/git/refs`,
    body: { ref: `refs/heads/${input.branch}`, sha },
  })
  if (created.status !== 201) {
    throw new GithubPublishError('github-write-failed')
  }
}

async function writeFile(input: {
  owner: string
  repo: string
  branch: string
  relativePath: string
  markdown: string
  message: string
}, call: GithubCaller) {
  const path = `/repos/${input.owner}/${input.repo}/contents/${encoded(`content/${input.relativePath}`)}`
  const read = async () => call({
    method: 'GET',
    path,
    query: { ref: input.branch },
  })
  const put = (sha?: string) => call({
    method: 'PUT',
    path,
    body: {
      message: input.message,
      content: Buffer.from(input.markdown, 'utf8').toString('base64'),
      branch: input.branch,
      sha,
    },
  })

  let current = await read()
  if (current.status !== 200 && current.status !== 404) {
    throw new GithubPublishError('github-read-failed')
  }
  let written = await put(current.status === 200 ? shaOf(current.data) : undefined)
  if (written.status === 409) {
    current = await read()
    if (current.status !== 200 || !shaOf(current.data)) {
      throw new GithubPublishError('github-write-failed')
    }
    written = await put(shaOf(current.data))
  }
  if (written.status !== 200 && written.status !== 201) {
    throw new GithubPublishError('github-write-failed')
  }
}

export async function commitContentAndOpenPull(input: {
  owner: string
  repo: string
  branch: string
  base: string
  relativePath: string
  markdown: string
  message: string
}, call: GithubCaller) {
  await ensureBranch(input, call)
  await writeFile(input, call)
  const pull = await call({
    method: 'POST',
    path: `/repos/${input.owner}/${input.repo}/pulls`,
    body: {
      title: input.message,
      head: input.branch,
      base: input.base,
      body: 'Publication depuis /admin.',
    },
  })
  if (pull.status === 201) {
    return { branch: input.branch, path: `content/${input.relativePath}`, pull: 'created' as const }
  }
  if (pull.status === 422 && pullAlreadyExists(pull.data)) {
    return { branch: input.branch, path: `content/${input.relativePath}`, pull: 'exists' as const }
  }
  throw new GithubPublishError('github-write-failed')
}

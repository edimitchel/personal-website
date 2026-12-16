import { describe, expect, it } from 'vitest'
import { commitContentAndOpenPull, GithubPublishError, type GithubCaller, type GithubReply } from '../../shared/admin/github-commit'

function fakeGithub(routes: Record<string, GithubReply | GithubReply[]>) {
  const calls: { method: string, path: string, body?: unknown }[] = []
  const call: GithubCaller = async (input) => {
    calls.push({ method: input.method, path: input.path, body: input.body })
    const key = `${input.method} ${input.path}`
    const reply = routes[key]
    if (!reply) {
      return { status: 500, data: { missing: key } }
    }
    if (Array.isArray(reply)) {
      const next = reply.shift()
      return next ?? { status: 500, data: { empty: key } }
    }
    return reply
  }
  return { call, calls }
}

const input = {
  owner: 'edimitchel',
  repo: 'personal-website',
  branch: 'content/admin',
  base: 'main',
  relativePath: 'articles/note.md',
  markdown: '# Note\n',
  message: 'content: articles/note.md',
}

describe('github content commit', () => {
  it('writes a new file and opens a pull request', async () => {
    const github = fakeGithub({
      'GET /repos/edimitchel/personal-website/git/ref/heads/content/admin': { status: 200, data: { object: { sha: 'branch' } } },
      'GET /repos/edimitchel/personal-website/contents/content/articles/note.md': { status: 404, data: {} },
      'PUT /repos/edimitchel/personal-website/contents/content/articles/note.md': { status: 201, data: {} },
      'POST /repos/edimitchel/personal-website/pulls': { status: 201, data: {} },
    })

    await expect(commitContentAndOpenPull(input, github.call)).resolves.toMatchObject({ pull: 'created' })
    const put = github.calls.find(call => call.method === 'PUT')
    expect(put?.body).toMatchObject({
      message: input.message,
      branch: 'content/admin',
      content: Buffer.from(input.markdown, 'utf8').toString('base64'),
    })
  })

  it('creates the branch from main and keeps an existing pull request', async () => {
    const github = fakeGithub({
      'GET /repos/edimitchel/personal-website/git/ref/heads/content/admin': { status: 404, data: {} },
      'GET /repos/edimitchel/personal-website/git/ref/heads/main': { status: 200, data: { object: { sha: 'main-sha' } } },
      'POST /repos/edimitchel/personal-website/git/refs': { status: 201, data: {} },
      'GET /repos/edimitchel/personal-website/contents/content/articles/note.md': { status: 200, data: { sha: 'file' } },
      'PUT /repos/edimitchel/personal-website/contents/content/articles/note.md': { status: 200, data: {} },
      'POST /repos/edimitchel/personal-website/pulls': {
        status: 422,
        data: { message: 'Validation Failed', errors: [{ message: 'A pull request already exists' }] },
      },
    })

    await expect(commitContentAndOpenPull(input, github.call)).resolves.toMatchObject({ pull: 'exists' })
    expect(github.calls.find(call => call.method === 'POST' && call.path.endsWith('/git/refs'))?.body).toEqual({
      ref: 'refs/heads/content/admin',
      sha: 'main-sha',
    })
    expect(github.calls.find(call => call.method === 'PUT')?.body).toMatchObject({ sha: 'file' })
  })

  it('retries the write once when GitHub reports a conflict', async () => {
    const github = fakeGithub({
      'GET /repos/edimitchel/personal-website/git/ref/heads/content/admin': { status: 200, data: {} },
      'GET /repos/edimitchel/personal-website/contents/content/articles/note.md': [
        { status: 200, data: { sha: 'old' } },
        { status: 200, data: { sha: 'new' } },
      ],
      'PUT /repos/edimitchel/personal-website/contents/content/articles/note.md': [
        { status: 409, data: {} },
        { status: 200, data: {} },
      ],
      'POST /repos/edimitchel/personal-website/pulls': { status: 201, data: {} },
    })

    await commitContentAndOpenPull(input, github.call)
    const writes = github.calls.filter(call => call.method === 'PUT')
    expect(writes.map(call => (call.body as { sha?: string }).sha)).toEqual(['old', 'new'])
  })

  it('does not open a pull request when the file write fails', async () => {
    const github = fakeGithub({
      'GET /repos/edimitchel/personal-website/git/ref/heads/content/admin': { status: 200, data: {} },
      'GET /repos/edimitchel/personal-website/contents/content/articles/note.md': { status: 404, data: {} },
      'PUT /repos/edimitchel/personal-website/contents/content/articles/note.md': { status: 502, data: {} },
    })

    await expect(commitContentAndOpenPull(input, github.call)).rejects.toBeInstanceOf(GithubPublishError)
    expect(github.calls.some(call => call.path.endsWith('/pulls'))).toBe(false)
  })
})

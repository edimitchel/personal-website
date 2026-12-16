import { $fetch } from 'ofetch'
import { decidePublish } from '~~/shared/admin/paths'
import { commitContentAndOpenPull, GithubPublishError, type GithubCaller } from '~~/shared/admin/github-commit'

const timeout = 15_000

export function publishState() {
  const config = useRuntimeConfig()
  const branch = String(config.github.branch ?? '')
  const token = String(config.githubToken ?? '')
  const reason = decidePublish({ branch, token })
  return {
    branch,
    ready: reason === 'ok',
    reason,
  }
}

function githubCaller(token: string): GithubCaller {
  const headers = {
    'Authorization': `Bearer ${token}`,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'personal-website-admin',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  return async (input) => {
    const result = await $fetch.raw(`https://api.github.com${input.path}`, {
      method: input.method,
      headers,
      query: input.query,
      body: input.body as Record<string, unknown> | undefined,
      timeout,
      ignoreResponseError: true,
    })
    return { status: result.status, data: result._data }
  }
}

export async function publishToGithub(relativePath: string, markdown: string) {
  const config = useRuntimeConfig()
  const state = publishState()
  if (state.reason === 'refused-branch') {
    throw createError({ statusCode: 403, statusMessage: 'refused-branch' })
  }
  if (state.reason === 'missing-token') {
    throw createError({ statusCode: 409, statusMessage: 'missing-token' })
  }

  try {
    return await commitContentAndOpenPull({
      owner: String(config.github.owner ?? ''),
      repo: String(config.github.repo ?? ''),
      branch: state.branch,
      base: 'main',
      relativePath,
      markdown,
      message: `content: ${relativePath}`,
    }, githubCaller(String(config.githubToken ?? '')))
  }
  catch (error) {
    if (error instanceof GithubPublishError) {
      throw createError({
        statusCode: error.code === 'github-read-failed' ? 502 : 502,
        statusMessage: error.code,
      })
    }
    throw error
  }
}

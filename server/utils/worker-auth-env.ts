const AUTH_ENV_KEYS = [
  'NUXT_APP_SECRET',
  'NUXT_BETTER_AUTH_SECRET',
  'BETTER_AUTH_SECRET',
  'BETTER_AUTH_SECRETS',
  'NUXT_PUBLIC_SITE_URL',
  'URL',
] as const

export function applyWorkerAuthEnv(source: Record<string, unknown>, target: NodeJS.ProcessEnv) {
  for (const key of AUTH_ENV_KEYS) {
    const value = source[key]
    if (typeof value === 'string' && value.length > 0 && !target[key])
      target[key] = value
  }
  if (!target.BETTER_AUTH_SECRET) {
    const secret = target.NUXT_BETTER_AUTH_SECRET || target.NUXT_APP_SECRET
    if (secret)
      target.BETTER_AUTH_SECRET = secret
  }
  if (!target.URL && target.NUXT_PUBLIC_SITE_URL)
    target.URL = target.NUXT_PUBLIC_SITE_URL
}

export function workerBindingEnv(event: { context?: Record<string, unknown> }) {
  const cloudflare = event.context?.cloudflare
  if (cloudflare && typeof cloudflare === 'object' && 'env' in cloudflare) {
    const env = (cloudflare as { env?: unknown }).env
    if (env && typeof env === 'object')
      return env as Record<string, unknown>
  }
  const platform = event.context?._platform
  if (platform && typeof platform === 'object' && 'cloudflare' in platform) {
    const env = (platform as { cloudflare?: { env?: unknown } }).cloudflare?.env
    if (env && typeof env === 'object')
      return env as Record<string, unknown>
  }
  const globalEnv = (globalThis as { __env__?: unknown }).__env__
  if (globalEnv && typeof globalEnv === 'object')
    return globalEnv as Record<string, unknown>
  return undefined
}

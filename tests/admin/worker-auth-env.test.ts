import { describe, expect, it } from 'vitest'
import { applyWorkerAuthEnv, workerBindingEnv } from '../../server/utils/worker-auth-env'

describe('worker auth env', () => {
  it('copies the worker secret and public URL onto the names Better Auth reads live', () => {
    const target: NodeJS.ProcessEnv = {}
    applyWorkerAuthEnv({
      NUXT_APP_SECRET: 'a'.repeat(32),
      NUXT_PUBLIC_SITE_URL: 'https://website-preview.edimitchel.workers.dev',
      DB: { prepare: () => undefined },
    }, target)
    expect(target.NUXT_APP_SECRET).toBe('a'.repeat(32))
    expect(target.BETTER_AUTH_SECRET).toBe('a'.repeat(32))
    expect(target.NUXT_PUBLIC_SITE_URL).toBe('https://website-preview.edimitchel.workers.dev')
    expect(target.URL).toBe('https://website-preview.edimitchel.workers.dev')
    expect(target.DB).toBeUndefined()
  })

  it('keeps a secret that is already set', () => {
    const target: NodeJS.ProcessEnv = { BETTER_AUTH_SECRET: 'b'.repeat(32) }
    applyWorkerAuthEnv({ NUXT_APP_SECRET: 'a'.repeat(32) }, target)
    expect(target.BETTER_AUTH_SECRET).toBe('b'.repeat(32))
  })

  it('reads the Cloudflare binding from the request context', () => {
    const env = workerBindingEnv({
      context: { cloudflare: { env: { NUXT_APP_SECRET: 'c'.repeat(32) } } },
    })
    expect(env).toEqual({ NUXT_APP_SECRET: 'c'.repeat(32) })
  })
})

import { defineVitestConfig } from '@nuxt/test-utils/config'

export default defineVitestConfig({
  test: {
    environment: 'nuxt',
    globals: true,
    // The Nuxt test environment cold-starts slower than Vitest's 10s hook limit.
    hookTimeout: 120_000,
    // you can optionally set nuxt-specific environment options
    environmentOptions: {
      nuxt: {
        domEnvironment: 'happy-dom', // 'happy-dom' (default) or 'jsdom'
        overrides: {
          // other nuxt config you want to pass
        },
      },
    },
  },
})

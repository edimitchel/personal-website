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
          // @nuxt/test-utils forces ssr: false and that default wins over this file.
          // The test runner is not a public site and cannot render OG images.
          ogImage: { enabled: false },
          site: { indexable: false },
        },
      },
    },
  },
})

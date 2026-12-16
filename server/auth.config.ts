import { APIError } from 'better-auth/api'
import { defineServerAuth } from '@nuxtjs/better-auth/config'
import { bootstrapMatches, isAllowedAdminEmail } from '~~/shared/admin/auth'

export default defineServerAuth((ctx) => {
  const adminEmail = String(ctx.runtimeConfig.adminEmail ?? '')
  const bootstrapToken = String(ctx.runtimeConfig.adminBootstrapToken ?? '')
  const extraOrigins = String(ctx.runtimeConfig.authTrustedOrigins ?? '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
  const clientId = String(ctx.runtimeConfig.githubOauth?.clientId ?? '')
  const clientSecret = String(ctx.runtimeConfig.githubOauth?.clientSecret ?? '')
  const github = clientId && clientSecret
    ? { github: { clientId, clientSecret } }
    : undefined

  return {
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: false,
      },
    },
    advanced: {
      useSecureCookies: !import.meta.dev,
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
    },
    ...(github ? { socialProviders: github } : {}),
    rateLimit: {
      storage: 'database',
    },
    trustedOrigins: [
      'https://micheledighoffer.fr',
      'https://website-preview.edimitchel.workers.dev',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      ...extraOrigins,
    ],
    databaseHooks: {
      user: {
        create: {
          before: async (user, context) => {
            if (!isAllowedAdminEmail(String(user.email ?? ''), adminEmail)) {
              throw new APIError('FORBIDDEN', {
                message: 'This account cannot be created.',
              })
            }
            const request = context && 'request' in context ? context.request : undefined
            const url = request instanceof Request ? request.url : ''
            if (url.includes('/sign-up/email')) {
              const provided = request instanceof Request
                ? request.headers.get('x-admin-bootstrap') ?? ''
                : ''
              if (!bootstrapMatches(provided, bootstrapToken)) {
                throw new APIError('FORBIDDEN', {
                  message: 'This account cannot be created.',
                })
              }
            }
            return { data: user }
          },
        },
      },
    },
  }
})

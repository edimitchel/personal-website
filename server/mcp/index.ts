import { accounts } from '@nuxtjs/mcp-toolkit/oauth/accounts'
import { defineMcpServer } from '@nuxtjs/mcp-toolkit/server'
import { sessionIsAdmin } from '~~/shared/admin/auth'

const writingScopes = ['content:read', 'content:write']

export default defineMcpServer({
  name: 'Michel Edighoffer',
  instructions: `Rédaction du site de Michel Edighoffer.
Lis le document avant de le modifier. save-draft enregistre un brouillon et ne publie rien.
Le français est dans les chemins qui contiennent /fr/. L'anglais est à la racine de la collection.
Conserve le frontmatter, les composants MDC et les champs techniques (slug, dates, icônes, URLs).`,
  oauth: accounts({
    login: '/admin/login',
    user: async (event) => {
      const session = await getUserSession(event)
      const email = session?.user?.email
      const allowed = String(useRuntimeConfig(event).adminEmail ?? '')
      if (!session?.user?.id || !sessionIsAdmin(email, allowed)) {
        return null
      }
      return {
        sub: String(session.user.id),
        name: session.user.name,
        email,
      }
    },
  }),
  authorize: (identity) => {
    const email = 'email' in identity && typeof identity.email === 'string' ? identity.email : ''
    const allowed = String(useRuntimeConfig().adminEmail ?? '')
    if (!sessionIsAdmin(email, allowed)) {
      return false
    }
    return writingScopes
  },
})

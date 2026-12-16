export function prerenderPublicBody(pathname: string) {
  const path = pathname.split('?')[0] || '/'
  if (path === '/api/auth/get-session') {
    return { session: null, user: null }
  }
  if (path === '/api/preview') {
    return { admin: false, enabled: false }
  }
  return undefined
}

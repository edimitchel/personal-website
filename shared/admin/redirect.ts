export function safeRedirect(value: unknown, fallback = '/admin') {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) {
    return fallback
  }
  if (value.includes('\\') || value.includes('://')) {
    return fallback
  }
  const path = value.split(/[?#]/)[0] ?? ''
  if (path === '/admin/login' || path === '/en/admin/login') {
    return fallback
  }
  return value
}

export function withLiveReturn(fullPath: string) {
  const hashAt = fullPath.indexOf('#')
  const hash = hashAt >= 0 ? fullPath.slice(hashAt) : ''
  const withoutHash = hashAt >= 0 ? fullPath.slice(0, hashAt) : fullPath
  const queryAt = withoutHash.indexOf('?')
  const path = queryAt >= 0 ? withoutHash.slice(0, queryAt) : withoutHash
  const params = new URLSearchParams(queryAt >= 0 ? withoutHash.slice(queryAt + 1) : '')
  params.set('live', '1')
  return `${path}?${params.toString()}${hash}`
}

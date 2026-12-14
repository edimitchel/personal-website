export function adminEditHref(routePath: string) {
  const contentPath = routeContentPath(routePath)
  if (!contentPath) {
    return null
  }
  const collection = contentPath.split('/')[0]
  if (collection !== 'pages' && collection !== 'articles' && collection !== 'projects') {
    return null
  }
  const params = new URLSearchParams({ path: contentPath })
  return `/admin/${collection}/edit?${params.toString()}`
}

export function routeContentPath(routePath: string) {
  const english = routePath === '/en' || routePath.startsWith('/en/')
  const bare = english ? (routePath.slice(3) || '/') : routePath
  const folder = english ? '' : 'fr/'
  if (bare === '/') {
    return `pages/${folder}about.md`
  }
  if (bare === '/legal') {
    return `pages/${folder}legal.md`
  }
  if (bare === '/articles') {
    return `pages/${folder}blog.md`
  }
  if (bare === '/projects') {
    return `pages/${folder}project.md`
  }
  const article = bare.match(/^\/articles\/([^/]+)$/)
  if (article?.[1]) {
    return `articles/${folder}${article[1]}.md`
  }
  const project = bare.match(/^\/projects\/([^/]+)$/)
  if (project?.[1]) {
    return `projects/${folder}${project[1]}.md`
  }
  return null
}

export function pathsFromGithubTree(collection: string, tree: { path?: string, type?: string }[]) {
  const prefix = `content/${collection}/`
  return tree.flatMap((item) => {
    if (item.type !== 'blob' || typeof item.path !== 'string') {
      return []
    }
    if (!item.path.startsWith(prefix) || !item.path.endsWith('.md')) {
      return []
    }
    return [item.path.slice('content/'.length)]
  }).sort()
}

export function matchContentFile(input: {
  guessed: string
  guessedExists: boolean
  files: { path: string, slug?: unknown }[]
}) {
  if (input.guessedExists) {
    return input.guessed
  }
  const slug = input.guessed.split('/').pop()?.replace(/\.md$/, '')
  const french = input.guessed.includes('/fr/')
  const match = input.files.find((file) => {
    const inFolder = french ? file.path.includes('/fr/') : !file.path.includes('/fr/')
    return inFolder && file.slug === slug
  })
  return match?.path ?? input.guessed
}

export function publicContentPath(input: {
  collection: string
  path: string
  locale: 'fr' | 'en'
  slug?: string
}) {
  const prefix = input.locale === 'en' ? '/en' : ''
  const stem = input.path.split('/').pop()?.replace(/\.md$/, '') ?? ''
  if (input.collection === 'pages') {
    if (stem === 'about') {
      return prefix || '/'
    }
    if (stem === 'legal') {
      return `${prefix}/legal`
    }
    if (stem === 'blog') {
      return `${prefix}/articles`
    }
    if (stem === 'project') {
      return `${prefix}/projects`
    }
    return null
  }
  const slug = (input.slug || stem).trim()
  if (!slug) {
    return null
  }
  if (input.collection === 'articles') {
    return `${prefix}/articles/${slug}`
  }
  if (input.collection === 'projects') {
    return `${prefix}/projects/${slug}`
  }
  return null
}

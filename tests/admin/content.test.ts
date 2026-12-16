import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import { displayTitle, illustrationFromFrontmatter, mergeFrontmatter, slugFromTitle, splitFrontmatter } from '../../shared/admin/document'
import { articleDocument, inspectHeading, withoutPageTitle } from '../../shared/admin/heading'
import { untranslatedParagraphs, type ProseBlock } from '../../shared/admin/paragraphs'
import { articleChoices } from '../../shared/admin/articles'
import { fileStemFromPath, groupByLocale, localeState, pathForLocale, type ListedDocument } from '../../shared/admin/locales'
import { safeRedirect, withLiveReturn } from '../../shared/admin/redirect'
import { adminEditHref, matchContentFile, pathsFromGithubTree, publicContentPath, routeContentPath } from '../../shared/site/route-content'
import { selectLiveMarkdown } from '../../shared/site/live-content'
import { bootstrapMatches, isAllowedAdminEmail, sessionIsAdmin } from '../../shared/admin/auth'
import { decidePublish, isAdminApiPath, isAdminPath, parseContentPath } from '../../shared/admin/paths'

describe('admin content paths', () => {
  it('accepts a markdown file inside its collection', () => {
    expect(parseContentPath('articles', 'articles/fr/new-website.md')).toEqual({
      ok: true,
      collection: 'articles',
      path: 'articles/fr/new-website.md',
    })
  })

  it('rejects a path that leaves the content tree', () => {
    expect(parseContentPath('articles', 'articles/../../.env').ok).toBe(false)
    expect(parseContentPath('articles', 'projects/logitud.md').ok).toBe(false)
    expect(parseContentPath('notes', 'notes/a.md').ok).toBe(false)
  })

  it('refuses publishing on main and without a token', () => {
    expect(decidePublish({ branch: 'main', token: 'present' })).toBe('refused-branch')
    expect(decidePublish({ branch: 'refs/heads/master', token: 'present' })).toBe('refused-branch')
    expect(decidePublish({ branch: 'content/admin', token: '  ' })).toBe('missing-token')
    expect(decidePublish({ branch: 'content/admin', token: 'present' })).toBe('ok')
  })

  it('recognises admin routes and ignores the public site', () => {
    expect(isAdminPath('/admin')).toBe(true)
    expect(isAdminPath('/admin/articles?x=1')).toBe(true)
    expect(isAdminPath('/en/admin/projects')).toBe(true)
    expect(isAdminPath('/api/admin/drafts')).toBe(true)
    expect(isAdminPath('/')).toBe(false)
    expect(isAdminPath('/articles')).toBe(false)
    expect(isAdminPath('/administration')).toBe(false)
  })

  it('guards admin APIs and leaves the login page to the session redirect', () => {
    expect(isAdminApiPath('/api/admin/drafts')).toBe(true)
    expect(isAdminApiPath('/api/admin/drafts?x=1')).toBe(true)
    expect(isAdminApiPath('/admin/login')).toBe(false)
    expect(isAdminApiPath('/api/preview')).toBe(false)
    expect(isAdminApiPath('/api/admin-auth/providers')).toBe(false)
  })

  it('allows only the configured admin address to create an account', () => {
    expect(isAllowedAdminEmail('Michel@Example.test', 'michel@example.test')).toBe(true)
    expect(isAllowedAdminEmail('other@example.test', 'michel@example.test')).toBe(false)
    expect(isAllowedAdminEmail('michel@example.test', '  ')).toBe(false)
    expect(isAllowedAdminEmail('', 'michel@example.test')).toBe(false)
  })

  it('keeps a session only when the email still matches the allowlist', () => {
    expect(sessionIsAdmin('michel@example.test', 'michel@example.test')).toBe(true)
    expect(sessionIsAdmin('old@example.test', 'michel@example.test')).toBe(false)
    expect(sessionIsAdmin(null, 'michel@example.test')).toBe(false)
    expect(sessionIsAdmin('michel@example.test', '')).toBe(false)
  })

  it('accepts the bootstrap secret only when it matches exactly', () => {
    expect(bootstrapMatches('secret-value', 'secret-value')).toBe(true)
    expect(bootstrapMatches(' secret-value ', 'secret-value')).toBe(true)
    expect(bootstrapMatches('secret-valuE', 'secret-value')).toBe(false)
    expect(bootstrapMatches('secret-value', '')).toBe(false)
    expect(bootstrapMatches('', 'secret-value')).toBe(false)
    expect(bootstrapMatches('short', 'secret-value')).toBe(false)
  })
})

describe('paragraph delta', () => {
  it('marks only the paragraphs added in a section', () => {
    const current: ProseBlock[] = [
      { kind: 'heading', text: 'Titre' },
      { kind: 'paragraph', text: 'Déjà là' },
      { kind: 'paragraph', text: 'Nouveau paragraphe' },
    ]
    const other: ProseBlock[] = [
      { kind: 'heading', text: 'Title' },
      { kind: 'paragraph', text: 'Already there' },
    ]
    expect(untranslatedParagraphs(current, other)).toEqual(['Nouveau paragraphe'])
  })

  it('keeps a leading heading aligned when the other locale starts with prose', () => {
    const current: ProseBlock[] = [
      { kind: 'heading', text: 'Un' },
      { kind: 'paragraph', text: 'Section' },
    ]
    const other: ProseBlock[] = [
      { kind: 'paragraph', text: 'Intro' },
    ]
    expect(untranslatedParagraphs(current, other)).toEqual(['Section'])
  })
})

describe('content draft migration', () => {
  it('creates the status column before the unique index', () => {
    const sql = readFileSync(resolve(process.cwd(), 'server/db/migrations/sqlite/0001_content_drafts.sql'), 'utf8')
    const db = new Database(':memory:')
    db.exec(sql)
    const columns = db.prepare('PRAGMA table_info(content_drafts)').all() as { name: string }[]
    expect(columns.map(column => column.name)).toContain('status')
    const indexes = db.prepare('PRAGMA index_list(content_drafts)').all() as { name: string }[]
    expect(indexes.map(index => index.name)).toContain('content_drafts_collection_path_status')
    db.close()
  })
})

describe('live preview body', () => {
  const draft = {
    status: 'draft' as const,
    frontmatter: { title: 'Brouillon' },
    body: 'Pas encore en ligne',
  }
  const published = {
    status: 'published' as const,
    frontmatter: { title: 'Publié' },
    body: '# Déjà titré\n',
  }

  it('hides drafts and published copies from visitors', () => {
    expect(selectLiveMarkdown({ admin: false, preview: true, draft, published })).toEqual({
      source: 'file',
      markdown: null,
    })
    expect(selectLiveMarkdown({ admin: true, preview: false, draft, published })).toEqual({
      source: 'file',
      markdown: null,
    })
  })

  it('shows the draft to an admin preview and prefixes a missing heading', () => {
    expect(selectLiveMarkdown({ admin: true, preview: true, draft, published })).toEqual({
      source: 'draft',
      markdown: '# Brouillon\n\nPas encore en ligne',
    })
  })

  it('keeps a body that already starts with a heading', () => {
    expect(selectLiveMarkdown({ admin: true, preview: true, draft: null, published })).toEqual({
      source: 'published',
      markdown: '# Déjà titré\n',
    })
  })
})

describe('live preview routes', () => {
  it('maps a content file to its public page', () => {
    expect(publicContentPath({ collection: 'pages', path: 'pages/fr/about.md', locale: 'fr' })).toBe('/')
    expect(publicContentPath({ collection: 'pages', path: 'pages/about.md', locale: 'en' })).toBe('/en')
    expect(publicContentPath({ collection: 'pages', path: 'pages/fr/blog.md', locale: 'fr' })).toBe('/articles')
    expect(publicContentPath({
      collection: 'articles',
      path: 'articles/fr/new-website.md',
      locale: 'fr',
      slug: 'new-webpage',
    })).toBe('/articles/new-webpage')
    expect(publicContentPath({
      collection: 'projects',
      path: 'projects/logitud.md',
      locale: 'en',
    })).toBe('/en/projects/logitud')
  })

  it('maps a public page to its content file', () => {
    expect(routeContentPath('/')).toBe('pages/fr/about.md')
    expect(routeContentPath('/en')).toBe('pages/about.md')
    expect(routeContentPath('/articles/new-website')).toBe('articles/fr/new-website.md')
    expect(routeContentPath('/en/projects/logitud')).toBe('projects/logitud.md')
  })

  it('links a public page to its admin editor', () => {
    expect(adminEditHref('/')).toBe('/admin/pages/edit?path=pages%2Ffr%2Fabout.md')
    expect(adminEditHref('/en')).toBe('/admin/pages/edit?path=pages%2Fabout.md')
    expect(adminEditHref('/articles/new-website')).toBe('/admin/articles/edit?path=articles%2Ffr%2Fnew-website.md')
    expect(adminEditHref('/en/projects/logitud')).toBe('/admin/projects/edit?path=projects%2Flogitud.md')
    expect(adminEditHref('/nowhere')).toBeNull()
  })

  it('keeps a login return on this site and asks the draft to open', () => {
    expect(safeRedirect('/admin/pages/edit?path=pages%2Ffr%2Fabout.md')).toBe('/admin/pages/edit?path=pages%2Ffr%2Fabout.md')
    expect(safeRedirect('/articles/note?live=1')).toBe('/articles/note?live=1')
    expect(safeRedirect('https://example.test')).toBe('/admin')
    expect(safeRedirect('//example.test')).toBe('/admin')
    expect(safeRedirect('/admin/login')).toBe('/admin')
    expect(safeRedirect('/mcp/oauth/authorize?redirect_uri=http://127.0.0.1:9/callback&code_challenge=abc')).toBe('/mcp/oauth/authorize?redirect_uri=http://127.0.0.1:9/callback&code_challenge=abc')
    expect(safeRedirect('/http://example.test')).toBe('/admin')
    expect(withLiveReturn('/en/projects/logitud')).toBe('/en/projects/logitud?live=1')
    expect(withLiveReturn('/articles/note?x=1')).toBe('/articles/note?x=1&live=1')
  })

  it('keeps markdown files of one collection from a GitHub tree', () => {
    expect(pathsFromGithubTree('articles', [
      { path: 'content/articles/note.md', type: 'blob' },
      { path: 'content/articles/fr', type: 'tree' },
      { path: 'content/projects/logitud.md', type: 'blob' },
      { path: 'content/articles/fr/note.md', type: 'blob' },
    ])).toEqual(['articles/fr/note.md', 'articles/note.md'])
  })

  it('maps a public slug onto the file that stores it', () => {
    expect(matchContentFile({
      guessed: 'articles/fr/new-webpage.md',
      guessedExists: false,
      files: [
        { path: 'articles/fr/new-website.md', slug: 'new-webpage' },
        { path: 'articles/new-website.md', slug: 'new-webpage' },
      ],
    })).toBe('articles/fr/new-website.md')
    expect(matchContentFile({
      guessed: 'articles/fr/new-website.md',
      guessedExists: true,
      files: [{ path: 'articles/fr/other.md', slug: 'new-website' }],
    })).toBe('articles/fr/new-website.md')
  })
})

describe('content locales', () => {
  it('pairs the same stem in French and English', () => {
    expect(fileStemFromPath('articles', 'articles/fr/new-website.md')).toBe('new-website')
    expect(pathForLocale('articles', 'new-website', 'en')).toBe('articles/new-website.md')
    expect(pathForLocale('articles', 'new-website', 'fr')).toBe('articles/fr/new-website.md')
  })

  it('marks a translation outdated when its source hash differs', () => {
    expect(localeState({
      locale: 'fr',
      sourceLocale: 'en',
      exists: true,
      storedHash: 'old',
      sourceHash: 'new',
    })).toBe('outdated')
    expect(localeState({
      locale: 'fr',
      sourceLocale: 'en',
      exists: true,
      storedHash: 'new',
      sourceHash: 'new',
    })).toBe('current')
    expect(localeState({
      locale: 'en',
      sourceLocale: 'en',
      exists: true,
      sourceHash: 'new',
    })).toBe('source')
    expect(localeState({
      locale: 'fr',
      sourceLocale: 'en',
      exists: false,
      sourceHash: 'new',
    })).toBe('missing')
    expect(localeState({
      locale: 'fr',
      sourceLocale: 'en',
      exists: true,
      storedHash: '',
      sourceHash: 'new',
    })).toBe('unstamped')
  })
})

describe('document title', () => {
  it('reads a leading heading and leaves the rest untouched', async () => {
    const heading = await inspectHeading('# Atom\n\nLe texte.\n')
    expect(heading.title).toBe('Atom')
    expect(heading.rest.startsWith('Le texte.')).toBe(true)
  })

  it('does not invent a title when the first heading is lower in the text', async () => {
    const heading = await inspectHeading('Intro.\n\n# Plus bas\n')
    expect(heading.title).toBe('')
    expect(heading.later).toBe('Plus bas')
  })

  it('keeps an article title in one place', async () => {
    const same = await inspectHeading('# Atom\n\nLe texte.\n')
    expect(articleDocument('Atom', '# Atom\n\nLe texte.\n', same)).toEqual({
      title: 'Atom',
      body: 'Le texte.\n',
    })
    const different = await inspectHeading('# Une section\n\nLe texte.\n')
    expect(articleDocument('Atom', '# Une section\n\nLe texte.\n', different)).toEqual({
      title: 'Atom',
      body: '# Une section\n\nLe texte.\n',
    })
    expect(withoutPageTitle('# Atom\n\nLe texte.\n', 'Atom')).toBe('Le texte.\n')
    expect(withoutPageTitle('Le texte.\n', 'Atom')).toBe('Le texte.\n')
  })
})

describe('slug suggestion', () => {
  it('builds a slug from the title without applying it', () => {
    expect(slugFromTitle('Développeur Web Full Stack & Innovateur Numérique')).toBe('developpeur-web-full-stack-innovateur-numerique')
    expect(slugFromTitle('  ')).toBe('')
  })
})

describe('admin frontmatter merge', () => {
  it('keeps unknown keys and drops empty form fields', () => {
    const split = splitFrontmatter('articles', {
      title: 'Atom',
      translate_state: 'approved',
      categories: ['Outils'],
    })

    expect(split.extras).toEqual({ translate_state: 'approved' })
    expect(split.fields.title).toBe('Atom')
    expect(split.fields.categories).toEqual(['Outils'])

    const merged = mergeFrontmatter('articles', {
      ...split.fields,
      title: 'Atom',
      description: '   ',
      draft: false,
    }, split.extras)

    expect(merged.title).toBe('Atom')
    expect(merged.translate_state).toBe('approved')
    expect(merged.categories).toEqual(['Outils'])
    expect(merged).not.toHaveProperty('description')
    expect(merged).not.toHaveProperty('draft')
  })

  it('uses the first heading when the file has no title', () => {
    expect(displayTitle({}, 'pages/blog.md', '# Blog\n\nHi')).toBe('Blog')
    expect(displayTitle({ title: 'About' }, 'pages/about.md', '# Other')).toBe('About')
    expect(displayTitle({}, 'pages/empty.md', '')).toBe('empty.md')
  })

  it('lists one document for both languages and flags a missing translation', () => {
    const documents = groupByLocale('pages', [
      { path: 'pages/blog.md', title: 'Blog', description: 'Ideas', image: '', slug: 'blog', hasDraft: false, hasPublished: true },
      { path: 'pages/fr/blog.md', title: 'Blog', description: 'Idées', image: '', slug: 'blog', hasDraft: true, hasPublished: true },
      { path: 'pages/fr/legal.md', title: 'Mentions légales', description: '', image: '/images/legal.png', slug: 'mentions-legales', hasDraft: false, hasPublished: true },
    ])

    expect(documents.map(document => document.stem)).toEqual(['blog', 'legal'])
    const blog = documents.find(document => document.stem === 'blog')
    expect(blog?.locales.map(locale => locale.exists)).toEqual([true, true])
    expect(blog?.hasDraft).toBe(true)
    const legal = documents.find(document => document.stem === 'legal')
    expect(legal?.path).toBe('pages/fr/legal.md')
    expect(legal?.locales.find(locale => locale.locale === 'en')?.exists).toBe(false)
    expect(legal?.image).toBe('/images/legal.png')
    expect(legal?.locales.find(locale => locale.locale === 'fr')?.slug).toBe('mentions-legales')
  })

  it('offers the article of the edited language, and keeps a slug that is no longer listed', () => {
    const documents: ListedDocument[] = [
      {
        stem: 'training-nuxt-interactive-platform',
        path: 'articles/fr/training-nuxt-interactive-platform.md',
        title: 'Former à Nuxt',
        description: '',
        image: '',
        hasDraft: false,
        hasPublished: true,
        locales: [
          { locale: 'fr', path: 'articles/fr/training-nuxt-interactive-platform.md', exists: true, title: 'Former à Nuxt', description: '', slug: 'training-nuxt-interactive-platform' },
          { locale: 'en', path: 'articles/training-nuxt-interactive-platform.md', exists: true, title: 'Training on Nuxt', description: '', slug: 'training-nuxt-interactive-platform' },
        ],
      },
      {
        stem: 'apprendre-transmettre-objectif-ultime-de-colibri-la-plateforme-innovante',
        path: 'articles/fr/apprendre-transmettre-objectif-ultime-de-colibri-la-plateforme-innovante.md',
        title: 'Apprendre à transmettre',
        description: '',
        image: '',
        hasDraft: false,
        hasPublished: true,
        locales: [
          { locale: 'fr', path: 'articles/fr/apprendre-transmettre-objectif-ultime-de-colibri-la-plateforme-innovante.md', exists: true, title: 'Apprendre à transmettre', description: '', slug: 'apprendre-transmettre-objectif-ultime-de-colibri-la-plateforme-innovante' },
          { locale: 'en', path: 'articles/apprendre-transmettre-objectif-ultime-de-colibri-la-plateforme-innovante.md', exists: false, title: '', description: '', slug: '' },
        ],
      },
      {
        stem: 'new-website',
        path: 'articles/fr/new-website.md',
        title: 'Nouveau site',
        description: '',
        image: '',
        hasDraft: false,
        hasPublished: true,
        locales: [
          { locale: 'fr', path: 'articles/fr/new-website.md', exists: true, title: 'Nouveau site', description: '', slug: 'new-webpage' },
          { locale: 'en', path: 'articles/new-website.md', exists: true, title: 'New website', description: '', slug: 'new-webpage' },
        ],
      },
    ]

    const french = articleChoices(documents, 'fr', '')
    expect(french.map(choice => choice.value)).toEqual([
      'apprendre-transmettre-objectif-ultime-de-colibri-la-plateforme-innovante',
      'training-nuxt-interactive-platform',
      'new-webpage',
    ])
    expect(french.find(choice => choice.value === 'new-webpage')?.label).toBe('Nouveau site')

    const english = articleChoices(documents, 'en', 'ancien-slug')
    expect(english.find(choice => choice.label === 'Apprendre à transmettre')?.value)
      .toBe('apprendre-transmettre-objectif-ultime-de-colibri-la-plateforme-innovante')
    expect(english.find(choice => choice.label === 'New website')?.value).toBe('new-webpage')
    expect(english.some(choice => choice.value === 'ancien-slug')).toBe(true)
  })

  it('keeps an illustration only when it is a local or http address', () => {
    expect(illustrationFromFrontmatter({ thumbnail: ' /images/a.png ' })).toBe('/images/a.png')
    expect(illustrationFromFrontmatter({ image: 'https://example.test/logo.svg' })).toBe('https://example.test/logo.svg')
    expect(illustrationFromFrontmatter({ thumbnail: '', image: 'javascript:alert(1)' })).toBe('')
    expect(illustrationFromFrontmatter({})).toBe('')
  })

  it('stores a numeric duration', () => {
    const merged = mergeFrontmatter('projects', {
      title: 'Logitud',
      duration: '12',
      categories: 'Web\nE-commerce',
    }, {})

    expect(merged.duration).toBe(12)
    expect(merged.categories).toEqual(['Web', 'E-commerce'])
  })

  it('keeps a chosen related article slug and drops an empty one', () => {
    expect(mergeFrontmatter('projects', {
      title: 'Colibri',
      relatedArticleSlug: 'apprendre-transmettre-objectif-ultime-de-colibri-la-plateforme-innovante',
    }, {}).relatedArticleSlug).toBe('apprendre-transmettre-objectif-ultime-de-colibri-la-plateforme-innovante')

    expect(mergeFrontmatter('projects', {
      title: 'Colibri',
      relatedArticleSlug: '  ',
    }, {})).not.toHaveProperty('relatedArticleSlug')
  })
})

import { describe, expect, it } from 'vitest'
import { filesFromCollectionEntries, githubEnvelopeEntries } from '../../shared/admin/github-content'

describe('github collection files', () => {
  it('keeps markdown from the collection root and from a locale folder', () => {
    expect(filesFromCollectionEntries('projects', [
      { name: 'colibri.md', type: 'blob', object: { text: '# Colibri\n' } },
      {
        name: 'fr',
        type: 'tree',
        object: {
          entries: [
            { name: 'colibri.md', type: 'blob', object: { text: '# Colibri FR\n' } },
            { name: 'note.txt', type: 'blob', object: { text: 'nope' } },
          ],
        },
      },
      { name: 'empty.md', type: 'blob', object: { text: null } },
    ])).toEqual([
      { path: 'projects/colibri.md', text: '# Colibri\n' },
      { path: 'projects/fr/colibri.md', text: '# Colibri FR\n' },
    ])
  })

  it('reads a successful envelope and ignores an error payload', () => {
    expect(githubEnvelopeEntries({
      data: { repository: { object: { entries: [{ name: 'a.md', type: 'blob' }] } } },
    })).toEqual([{ name: 'a.md', type: 'blob' }])
    expect(githubEnvelopeEntries({
      data: { repository: { object: null } },
      errors: [{ message: 'rate limit' }],
    })).toBeNull()
    expect(githubEnvelopeEntries(null)).toBeNull()
  })
})

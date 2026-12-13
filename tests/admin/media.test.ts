import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { collectLocalImagePaths } from '../../scripts/local-image-manifest'
import { collectPublishedContent } from '../../scripts/published-content'
import { imageObjectName, localImageSrc, mediaAlt, mediaPreview, uploadedImageSrc } from '../../shared/admin/media'

describe('media library', () => {
  it('keeps a public image path and rejects anything outside it', () => {
    expect(localImageSrc('images/self-image.jpeg')).toBe('/images/self-image.jpeg')
    expect(localImageSrc('/images/projects/colibri/caption.png')).toBe('/images/projects/colibri/caption.png')
    expect(localImageSrc('images/../.env')).toBe('')
    expect(localImageSrc('images/../../secret.png')).toBe('')
    expect(localImageSrc('notes/a.png')).toBe('')
    expect(localImageSrc('images/note.txt')).toBe('')
  })

  it('maps an uploaded object to the public media route', () => {
    expect(uploadedImageSrc('images/1730000000000-photo.png')).toBe('/media/images/1730000000000-photo.png')
    expect(uploadedImageSrc('/images/a.webp')).toBe('/media/images/a.webp')
    expect(uploadedImageSrc('images/../secret.png')).toBe('')
    expect(uploadedImageSrc('other/a.png')).toBe('')
  })

  it('names an upload from the file and keeps a known extension', () => {
    expect(imageObjectName('Mon photo.png')).toBe('Mon-photo.png')
    expect(imageObjectName('../../etc/passwd.png')).toBe('passwd.png')
    expect(imageObjectName('portrait', 'image/jpeg')).toBe('portrait.jpg')
    expect(imageObjectName('', 'text/plain')).toBe('image')
  })

  it('builds an alt from the file name and drops the upload timestamp', () => {
    expect(mediaAlt('/media/images/1730000000000-photo-equipe.png')).toBe('photo equipe')
    expect(mediaAlt('/images/projects/colibri/caption.png')).toBe('caption')
  })

  it('only previews site paths and http links', () => {
    expect(mediaPreview('/images/self-image.jpeg')).toBe('/images/self-image.jpeg')
    expect(mediaPreview('https://example.test/a.png')).toBe('https://example.test/a.png')
    expect(mediaPreview('javascript:alert(1)')).toBe('')
    expect(mediaPreview('//evil.test/a.png')).toBe('')
  })

  it('lists the images shipped in public', () => {
    const paths = collectLocalImagePaths()
    expect(paths).toContain('/images/self-image.jpeg')
    expect(paths.every(path => path.startsWith('/images/') && !path.includes('..'))).toBe(true)
    expect(JSON.parse(readFileSync('server/assets/local-images.json', 'utf8'))).toEqual(paths)
  })

  it('packs the published markdown for the worker', () => {
    const files = collectPublishedContent()
    const path = 'articles/fr/les-outils-gratuits-que-jutilise.md'
    expect(files[path]).toContain('title: Les outils gratuits que j\'utilise')
    expect(Object.keys(files).every(key => !key.includes('..') && key.endsWith('.md'))).toBe(true)
  })
})

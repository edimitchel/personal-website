import { parseMarkdown } from 'comark'

export type AboutGroup = {
  category: string
  icon: string
  items: string[]
}

export type AboutTech = {
  name: string
  iconName: string
  level: string
}

export type AboutStack = {
  category: string
  technologies: AboutTech[]
}

export type AboutPassion = {
  title: string
  icon: string
  description: string
}

export type AboutService = {
  name: string
  icon: string
  description: string
}

export type AboutContent = {
  name: string
  title: string
  description: string
  skillsTitle: string
  stackTitle: string
  passionsTitle: string
  enterpriseTitle: string
  experiencesTitle: string
  skills: AboutGroup[]
  stack: AboutStack[]
  passions: AboutPassion[]
  missionTitle: string
  mission: string
  visionTitle: string
  vision: string
  servicesTitle: string
  services: AboutService[]
}

type Node = string | Block
type Block = [string, Record<string, unknown>, ...Node[]]

function isBlock(value: unknown): value is Block {
  return Array.isArray(value) && typeof value[0] === 'string'
}

function children(block: Block): Node[] {
  return block.slice(2) as Node[]
}

function textOf(node: Node): string {
  if (typeof node === 'string') {
    return node
  }
  return children(node).map(child => textOf(child)).join('')
}

function prop(block: Block, key: string) {
  const props = block[1] ?? {}
  const camel = key.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
  const value = props[key] ?? props[`:${key}`] ?? props[camel] ?? props[`:${camel}`]
  return value == null ? '' : String(value)
}

function listItems(block: Block) {
  const items: string[] = []
  const walk = (node: Node) => {
    if (!isBlock(node)) {
      return
    }
    if (node[0] === 'li') {
      const label = textOf(node).replace(/\s+/g, ' ').trim()
      if (label) {
        items.push(label)
      }
      return
    }
    children(node).forEach(walk)
  }
  children(block).forEach(walk)
  return items
}

function slot(block: Block, name: string) {
  return children(block).find((child): child is Block => {
    return isBlock(child) && child[0] === 'template' && child[1]?.name === name
  })
}

function blocksNamed(nodes: Node[], name: string) {
  return nodes.filter((node): node is Block => isBlock(node) && node[0] === name)
}

function paragraph(nodes: Node[]) {
  const found = nodes.find((node): node is Block => isBlock(node) && (node[0] === 'p' || node[0] === 'h1' || node[0] === 'h2'))
  return found ? textOf(found).replace(/\s+/g, ' ').trim() : ''
}

function heading(nodes: Node[]) {
  const found = nodes.find((node): node is Block => isBlock(node) && (node[0] === 'h1' || node[0] === 'h2'))
  return found ? textOf(found).replace(/\s+/g, ' ').trim() : ''
}

function fromSlots(about: Block, frontmatter: Record<string, unknown>): AboutContent {
  const identitySlot = slot(about, 'identity')
  const identity = identitySlot ? children(identitySlot) : []
  const skills = slot(about, 'skills')
  const stack = slot(about, 'stack')
  const passions = slot(about, 'passions')
  const enterprise = slot(about, 'enterprise')
  const enterpriseNodes = enterprise ? children(enterprise) : []
  const mission = blocksNamed(enterpriseNodes, 'enterprise-mission')[0]
  const vision = blocksNamed(enterpriseNodes, 'enterprise-vision')[0]
  const services = blocksNamed(enterpriseNodes, 'enterprise-services')[0]

  return {
    name: String(frontmatter.name ?? ''),
    title: heading(identity),
    description: paragraph(identity.filter(node => !(isBlock(node) && (node[0] === 'h1' || node[0] === 'h2')))),
    skillsTitle: prop(about, 'skills-title'),
    stackTitle: prop(about, 'stack-title'),
    passionsTitle: prop(about, 'passions-title'),
    enterpriseTitle: prop(about, 'enterprise-title'),
    experiencesTitle: prop(about, 'experiences-title'),
    skills: blocksNamed(skills ? children(skills) : [], 'skill-group').map(group => ({
      category: prop(group, 'category'),
      icon: prop(group, 'icon'),
      items: listItems(group),
    })),
    stack: blocksNamed(stack ? children(stack) : [], 'stack-group').map(group => ({
      category: prop(group, 'category'),
      technologies: blocksNamed(children(group), 'tech-item').map(tech => ({
        name: prop(tech, 'name'),
        iconName: prop(tech, 'icon'),
        level: prop(tech, 'level'),
      })),
    })),
    passions: blocksNamed(passions ? children(passions) : [], 'passion-card').map(card => ({
      title: prop(card, 'title'),
      icon: prop(card, 'icon'),
      description: textOf(card).replace(/\s+/g, ' ').trim(),
    })),
    missionTitle: mission ? prop(mission, 'title') : '',
    mission: textOf(mission ?? ['enterprise-mission', {}]).trim(),
    visionTitle: vision ? prop(vision, 'title') : '',
    vision: textOf(vision ?? ['enterprise-vision', {}]).trim(),
    servicesTitle: services ? prop(services, 'title') : '',
    services: blocksNamed(enterpriseNodes, 'service-item').map(service => ({
      name: prop(service, 'name'),
      icon: prop(service, 'icon'),
      description: textOf(service).replace(/\s+/g, ' ').trim(),
    })),
  }
}

function asGroups(value: unknown): AboutGroup[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.map((entry) => {
    const group = entry as Record<string, unknown>
    return {
      category: String(group.category ?? ''),
      icon: String(group.icon ?? ''),
      items: Array.isArray(group.items) ? group.items.map(item => String(item)) : [],
    }
  })
}

function fromProps(props: Record<string, unknown>, frontmatter: Record<string, unknown>): AboutContent {
  const enterprise = (props[':enterprise'] ?? {}) as Record<string, unknown>
  const services = Array.isArray(enterprise.services) ? enterprise.services : []
  const stack = Array.isArray(props[':techStack']) ? props[':techStack'] : []
  const passions = Array.isArray(props[':passions']) ? props[':passions'] : []

  return {
    name: String(frontmatter.name ?? ''),
    title: String(frontmatter.title ?? ''),
    description: String(frontmatter.description ?? ''),
    skillsTitle: String(props['skills-title'] ?? props.skillsTitle ?? ''),
    stackTitle: String(props['stack-title'] ?? props.stackTitle ?? ''),
    passionsTitle: String(props['passions-title'] ?? props.passionsTitle ?? ''),
    enterpriseTitle: String(props['enterprise-title'] ?? props.enterpriseTitle ?? ''),
    experiencesTitle: String(props['experiences-title'] ?? props.experiencesTitle ?? ''),
    skills: asGroups(props[':skills']),
    stack: stack.map((entry) => {
      const group = entry as Record<string, unknown>
      const technologies = Array.isArray(group.technologies) ? group.technologies : []
      return {
        category: String(group.category ?? ''),
        technologies: technologies.map((tech) => {
          const item = tech as Record<string, unknown>
          return {
            name: String(item.name ?? ''),
            iconName: String(item.iconName ?? ''),
            level: String(item.level ?? ''),
          }
        }),
      }
    }),
    passions: passions.map((entry) => {
      const passion = entry as Record<string, unknown>
      return {
        title: String(passion.title ?? ''),
        icon: String(passion.icon ?? ''),
        description: String(passion.description ?? ''),
      }
    }),
    missionTitle: String(enterprise.missionTitle ?? ''),
    mission: String(enterprise.mission ?? ''),
    visionTitle: String(enterprise.visionTitle ?? ''),
    vision: String(enterprise.vision ?? ''),
    servicesTitle: String(enterprise.servicesTitle ?? ''),
    services: services.map((entry) => {
      const service = entry as Record<string, unknown>
      return {
        name: String(service.name ?? ''),
        icon: String(service.icon ?? ''),
        description: String(service.description ?? ''),
      }
    }),
  }
}

export async function readAbout(body: string, frontmatter: Record<string, unknown>) {
  const document = await parseMarkdown(body)
  const about = ((document.nodes ?? []) as Node[]).find((node): node is Block => {
    return isBlock(node) && node[0].toLowerCase() === 'about'
  })
  if (!about) {
    return fromProps({}, frontmatter)
  }
  if (children(about).some(node => isBlock(node) && node[0] === 'template')) {
    return fromSlots(about, frontmatter)
  }
  return fromProps(about[1] ?? {}, frontmatter)
}

function lines(items: string[]) {
  return items.map(item => `- ${item}`).join('\n')
}

function block(name: string, attrs: Record<string, string>, content = '') {
  const attributes = Object.entries(attrs)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}="${value.replaceAll('"', '\\"')}"`)
    .join(' ')
  const opening = attributes ? `:::${name}{${attributes}}` : `:::${name}`
  return content ? `${opening}\n${content}\n:::` : `${opening}\n:::`
}

export function sliceAboutBlock(src: string) {
  if (!/^::+about\b/i.test(src)) {
    return undefined
  }
  const lines = src.split('\n')
  let depth = 0
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? ''
    if (/^:+[A-Za-z]/.test(line)) {
      depth += 1
      continue
    }
    if (/^:+\s*$/.test(line)) {
      depth -= 1
      if (depth === 0) {
        return lines.slice(0, index + 1).join('\n')
      }
    }
  }
  return undefined
}

function quotedAttr(key: string, value: string) {
  const trimmed = value.trim()
  if (!trimmed) {
    return ''
  }
  return `${key}="${trimmed.replaceAll('"', '\\"')}"`
}

function aboutOpening(content: AboutContent) {
  const attrs = [
    ':experiences="experiences"',
    quotedAttr('skills-title', content.skillsTitle),
    quotedAttr('stack-title', content.stackTitle),
    quotedAttr('passions-title', content.passionsTitle),
    quotedAttr('enterprise-title', content.enterpriseTitle),
    quotedAttr('experiences-title', content.experiencesTitle),
  ].filter(Boolean)
  return `::About{${attrs.join(' ')}}`
}

export function writeAboutBlock(content: AboutContent) {
  const skills = content.skills.map(group => block('skill-group', {
    category: group.category,
    icon: group.icon,
  }, lines(group.items))).join('\n\n')

  const stack = content.stack.map((group) => {
    const technologies = group.technologies.map(tech => block('tech-item', {
      name: tech.name,
      icon: tech.iconName,
      level: tech.level,
    })).join('\n')
    return block('stack-group', { category: group.category }, technologies)
  }).join('\n\n')

  const passions = content.passions.map(passion => block('passion-card', {
    title: passion.title,
    icon: passion.icon,
  }, passion.description)).join('\n\n')

  const services = content.services.map(service => block('service-item', {
    name: service.name,
    icon: service.icon,
  }, service.description)).join('\n\n')

  return [
    aboutOpening(content),
    '#identity',
    `# ${content.title}`,
    '',
    content.description,
    '',
    '#skills',
    skills,
    '',
    '#stack',
    stack,
    '',
    '#passions',
    passions,
    '',
    '#enterprise',
    block('enterprise-mission', { title: content.missionTitle }, content.mission),
    '',
    block('enterprise-vision', { title: content.visionTitle }, content.vision),
    '',
    block('enterprise-services', { title: content.servicesTitle }),
    '',
    services,
    '::',
  ].join('\n')
}

export function writeAbout(content: AboutContent) {
  return `${writeAboutBlock(content)}\n\n::ContactForm\n::\n`
}

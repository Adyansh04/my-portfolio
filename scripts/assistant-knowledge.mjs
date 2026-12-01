#!/usr/bin/env node
/**
 * What the AI assistant knows, written from content/ so it cannot drift from the site.
 *
 *   npm run assistant:knowledge
 *
 * Writes the same text twice. public/assistant.txt is published with the site, and the chat Worker
 * reads it from there, so deploying the site is all it takes to teach the assistant something new.
 * worker/src/knowledge.js is the copy bundled into the Worker for when the site cannot be reached.
 * Both are generated: edit content/, not them.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { contactCommands, credentialGroups, education, experiences, hackathons, projects, site, techStack } from '../content/index.ts'

const SITE = 'https://adyansh04.github.io/my-portfolio'
/** the Worker checks for this line before it trusts a fetched copy */
export const HEADER = '# Adyansh Gupta: the facts on his portfolio'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const real = (url) => (url && url !== '#' ? url : null)
const list = (items) => items.map((x) => `- ${x}`).join('\n')

const project = (p) => {
  const where = [p.year, p.venue].filter(Boolean).join(', ')
  const links = [real(p.links.github) && `GitHub ${p.links.github}`, real(p.links.demo) && `Demo ${p.links.demo}`].filter(Boolean)
  return [
    `### ${p.title}`,
    `${site.sections.projects.groups[p.group].label}. ${where}.${p.award ? ` Award: ${p.award}.` : ''}`,
    p.gist,
    list(p.points.map((point, i) => (p.pointLeads[i] ? `${p.pointLeads[i]}: ${point}` : point))),
    p.metrics.length ? `Numbers: ${p.metrics.map((m) => `${m.value} ${m.label}`).join('; ')}.` : '',
    `How it works: ${p.details.approach.join('; ')}.`,
    p.details.challenges.length ? `Hard parts: ${p.details.challenges.map((c) => `${c.title} (${c.problem} Fix: ${c.solution})`).join(' ')}` : '',
    `Tech: ${p.details.techStack.join(', ')}.`,
    links.length ? `Links: ${links.join(', ')}.` : '',
  ].filter(Boolean).join('\n')
}

/** what he is doing now: whatever in content/ still runs to "Present" */
const current = [
  ...education.filter((e) => /present/i.test(e.years)).map((e) => `${e.degree} at ${e.school}`),
  ...experiences.filter((e) => /present/i.test(e.period)).map((e) => `${e.title} at ${e.company} (since ${e.period.split(' - ')[0]})`),
]

/**
 * Skill -> every project and role whose text mentions it, for "where has he used X?". A lookup is
 * surer than a model reading 21 entries, and the tags on the cards are too few to answer from.
 * "ROS/ROS2" meets "ROS 2", "MoveIt" meets "MoveIt2", "C++" meets "C++20"; "Git" does not meet "GitHub".
 */
const mentions = (skill) => {
  const alternatives = skill.split('/').map((alt) => alt.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/([A-Za-z])(\d)/g, '$1\\s?$2').replace(/ /g, '\\s?'))
  return new RegExp(`(?<![A-Za-z0-9])(?:${alternatives.join('|')})(?:\\s?\\d+)?(?![A-Za-z])`, 'i')
}
const short = (title) => title.split(/[:(]/)[0].trim()
const said = {
  projects: projects.map((p) => [short(p.title), [p.title, p.gist, ...p.points, p.description, ...p.details.approach, ...p.details.challenges.flatMap((c) => [c.problem, c.solution]), ...p.details.techStack, ...p.tags].join('\n')]),
  roles: experiences.map((e) => [e.company, [e.title, e.description, ...e.badges].join('\n')]),
}
const index = techStack.flatMap((skill) => {
  const where = (entries) => entries.filter(([, words]) => mentions(skill).test(words)).map(([name]) => name)
  const [inProjects, inRoles] = [where(said.projects), where(said.roles)]
  if (!inProjects.length && !inRoles.length) return []
  return [`${skill}: ${[inProjects.length && `projects ${inProjects.join(', ')}`, inRoles.length && `roles at ${inRoles.join(', ')}`].filter(Boolean).join('; ')}`]
})

const contact = contactCommands.filter((c) => c.label !== 'GitHub').map((c) => c.link.replace(/^mailto:/, '')).join(' or ')

/** the projects whose venue is this employer, so "what did he do at X" reaches their numbers */
const madeAt = (company) => projects.filter((p) => p.venue.toLowerCase() === company.toLowerCase()).map((p) => short(p.title))

const role = (e) => [
  `### ${e.title}, ${e.company}`,
  `${e.location}. ${e.period}.`,
  e.description,
  e.badges.length ? `Skills: ${e.badges.join(', ')}.` : '',
  madeAt(e.company).length ? `Projects from this role, described under Projects: ${madeAt(e.company).join(', ')}.` : '',
].filter(Boolean).join('\n')

const text = [
  HEADER,
  `Generated from the site's content. ${projects.length} projects, ${experiences.length} roles, ${hackathons.length} hackathons.`,

  '## Profile',
  `${site.name}, ${site.role}. ${site.tagline}`,
  site.mission,
  `Right now: ${current.join('; ')}.`,
  `Portfolio: ${SITE}/ (each project has a sheet there with a diagram, media and the full write-up). Resume: ${SITE}/resume.pdf`,
  `Contact: ${contactCommands.map((c) => `${c.label} ${c.link.replace(/^mailto:/, '')}`).join(', ')}.`,

  '## Education',
  list(education.map((e) => `${e.degree}, ${e.school}, ${e.country} (${e.years})`)),

  '## Experience, newest first',
  ...experiences.map(role),

  `## Projects, in the portfolio's order`,
  ...projects.map(project),

  '## Where each skill shows up (every project and role whose text mentions it)',
  list(index),

  '## Hackathons and awards',
  list(hackathons.map((h) => `${h.rank}: ${h.title}, ${h.organizer}, ${h.date}. ${h.description}`)),

  ...credentialGroups.flatMap((g) => [
    `## ${g.title}`,
    list(g.items.map((c) => `${c.title} (${[c.id, c.year, c.status].filter(Boolean).join(', ')}). ${c.description}${real(c.link) ? ` ${c.link}` : ''}`)),
  ]),

  '## Tech stack',
  `${techStack.join(', ')}.`,
].join('\n\n') + '\n'

await mkdir(join(root, 'worker/src'), { recursive: true })
await writeFile(join(root, 'public/assistant.txt'), text)
await writeFile(join(root, 'worker/src/knowledge.js'), `// generated by scripts/assistant-knowledge.mjs from content/: do not edit\nexport default ${JSON.stringify(text)}\n\n// where to send someone the assistant cannot answer\nexport const contact = ${JSON.stringify(contact)}\n`)
console.log(`✓ assistant knowledge: ${text.length} characters, about ${Math.round(text.length / 4)} tokens → public/assistant.txt, worker/src/knowledge.js`)

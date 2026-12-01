'use client'

import { useState } from 'react'
import { Calendar, ExternalLink, Github, MapPin, Trophy } from 'lucide-react'
import { site } from '@/content/site'
import { projects } from '@/content/projects'
import type { ProjectGroup } from '@/content/types'
import { useMission } from '@/lib/mission/store'
import { Eyebrow } from '../ui/Eyebrow'
import { Chip } from '../ui/Chip'
import { Panel } from '../ui/Panel'
import { TagFilter } from './TagFilter'
import { Pipeline } from '../ui/Pipeline'
import { MetricFigure } from '../ui/MetricFigure'
import { flowFor } from '@/components/flow/FlowCanvas'
import { ProjectSheet } from './ProjectSheet'

export const projectCode = (id: number) => `PRJ-${String(id).padStart(3, '0')}`

const GROUPS = Object.keys(site.sections.projects.groups) as ProjectGroup[]
/** index of the first project of each group: the hall is laid out in this order */
const FIRST = Object.fromEntries(GROUPS.map((g) => [g, projects.findIndex((p) => p.group === g)])) as Record<ProjectGroup, number>

/** Scroll to the moment the robot is standing at a project's pedestal. */
function jumpTo(index: number) {
  const el = document.getElementById('projects')
  if (!el || index < 0) return
  const top = el.getBoundingClientRect().top + window.scrollY
  const travel = el.offsetHeight - window.innerHeight
  window.scrollTo({ top: top + ((index + 0.8) / projects.length) * travel, behavior: 'smooth' })
}

/**
 * Projects zone layout: a slim tech-tag strip along the top, a compact heading top-left, and the
 * project card pinned to the right edge — the middle of the frame stays free for the pedestal holograms.
 */
export function ProjectsSection() {
  const [openId, setOpenId] = useState<number | null>(null)
  const activeTag = useMission((s) => s.activeTag)
  const beat = useMission((s) => s.beat)
  const open = projects.find((p) => p.id === openId) ?? null
  const current = projects[Math.min(projects.length - 1, Math.max(0, beat))]

  return (
    <div className="pz relative h-full">
      {/* tech-tag filter: one scrollable row under the HUD status */}
      <div className="pz-abs absolute left-6 right-6 top-[5.75rem] hidden md:block sm:left-10 sm:right-10 lg:right-[min(30rem,38vw)]">
        <TagFilter compact />
      </div>

      {/* heading: compact, top-left, with the four groups as a way to jump along the hall */}
      <div className="pz-abs absolute left-6 top-[8.875rem] sm:left-10">
        <Eyebrow>ZONE 03 · {site.sections.projects.eyebrow}</Eyebrow>
        <div className="mt-2 flex items-baseline gap-4">
          <h2 className="font-display text-4xl font-bold uppercase tracking-wide text-text sm:text-5xl">{site.sections.projects.title}</h2>
          <span className="font-mono text-[0.6875rem] tracking-[0.14em] text-muted">
            <span className="text-text">{String(beat + 1).padStart(2, '0')}</span> / {String(projects.length).padStart(2, '0')}
          </span>
        </div>
        <div role="group" aria-label="Project groups" className="pointer-events-auto mt-3 hidden flex-col items-start gap-1 md:flex">
          {GROUPS.map((g) => {
            const on = current?.group === g
            const count = projects.filter((p) => p.group === g).length
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                onClick={() => jumpTo(FIRST[g])}
                className={`flex items-center gap-2 rounded-sm border px-2 py-0.5 font-mono text-[0.6875rem] uppercase leading-5 tracking-[0.1em] transition-colors ${
                  on ? 'border-accent bg-accent/15 text-accent' : 'border-grid bg-ground/85 text-muted hover:border-muted hover:text-text'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-accent' : 'bg-grid'}`} />
                {site.sections.projects.groups[g].short}
                <span className="text-[0.625rem] opacity-70">{String(count).padStart(2, '0')}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* project card: right edge, vertically centred, narrow */}
      <div className="pz-abs absolute right-6 top-1/2 w-[min(27.5rem,calc(100vw-3rem))] -translate-y-1/2 sm:right-10 lg:w-[min(27.5rem,36vw)]">
        <div className="beat-stack">
          {projects.map((p, i) => {
            const dim = activeTag !== null && !p.tags.includes(activeTag)
            return (
              <Panel key={p.id} className={`beat !p-5 transition-opacity sm:!p-6 ${dim ? 'saturate-0' : ''}`} style={{ '--i': i } as React.CSSProperties}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[0.6875rem] tracking-[0.1em] text-muted">
                  <span className="text-accent">{projectCode(p.id)}</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {p.venue}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> {p.year}
                  </span>
                </div>
                {p.award && (
                  <div className="mt-2 inline-flex items-center gap-1 rounded-sm border border-gold/40 bg-gold/10 px-1.5 font-mono text-[0.6875rem] tracking-[0.1em] text-gold">
                    <Trophy className="h-3 w-3" /> {p.award}
                  </div>
                )}
                <h3 className="mt-3 text-xl font-semibold leading-snug text-text">{p.title}</h3>
                {/* The card is read in a second or two while the camera holds. So: one sentence, the
                    system as a strip of its parts, three claims each behind a one-word handle, and the
                    numbers drawn as figures. Everything else is on the sheet. */}
                <p className="mt-2 text-[0.9375rem] leading-snug text-text">{p.gist}</p>
                <Pipeline items={p.details.spine} color={flowFor(p).accent} className="mt-3" />
                <ul className="mt-3 space-y-1.5">
                  {p.points.map((pt, k) => (
                    <li key={pt} className="text-[0.8125rem] leading-snug text-muted">
                      <span className="mr-1.5 font-mono text-[0.625rem] font-medium uppercase tracking-[0.1em]" style={{ color: flowFor(p).accent }}>
                        {p.pointLeads[k]}
                      </span>
                      {pt}
                    </li>
                  ))}
                </ul>
                {p.metrics.length > 0 && (
                  <dl className="mt-3.5 flex flex-wrap items-start gap-x-5 gap-y-2.5 border-t border-grid pt-3">
                    {p.metrics.map((m) => (
                      <MetricFigure key={m.label} metric={m} compact />
                    ))}
                  </dl>
                )}
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {p.tags.map((t) => (
                    <Chip key={t} active={activeTag === t} dim={dim}>
                      {t}
                    </Chip>
                  ))}
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <button type="button" onClick={() => setOpenId(p.id)} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-[#141414] transition hover:brightness-110 pointer-coarse:py-3">
                    Open sheet
                  </button>
                  {p.links.github !== '#' && (
                    <a href={p.links.github} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-md border border-grid px-3.5 py-2 text-sm text-text transition hover:border-muted pointer-coarse:py-3">
                      <Github className="h-4 w-4" /> Source
                    </a>
                  )}
                  {p.links.demo !== '#' && (
                    <a href={p.links.demo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-md border border-grid px-3.5 py-2 text-sm text-text transition hover:border-muted pointer-coarse:py-3">
                      <ExternalLink className="h-4 w-4" /> Demo
                    </a>
                  )}
                </div>
              </Panel>
            )
          })}
        </div>
      </div>

      <ProjectSheet project={open} onClose={() => setOpenId(null)} />
    </div>
  )
}

'use client'

import type { CSSProperties } from 'react'
import { Check, ExternalLink, Github, TriangleAlert } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { MediaCarousel } from '@/components/media-carousel'
import { FlowCanvas, flowFor } from '@/components/flow/FlowCanvas'
import { projects } from '@/content/projects'
import type { Project } from '@/content/types'
import { Chip } from '../ui/Chip'
import { Pipeline } from '../ui/Pipeline'
import { MetricFigure } from '../ui/MetricFigure'

const ACCENT = '#FF7A1A'
const code = (id: number) => `PRJ-${String(id).padStart(3, '0')}`

/** Engineering-drawing title block (borrowed from Direction B). Every field is real project data. */
function TitleBlock({ p }: { p: Project }) {
  const sheetNo = projects.findIndex((x) => x.id === p.id) + 1
  const cell = 'border-grid px-3 py-2 font-mono text-[0.6875rem] leading-4 tracking-[0.08em]'
  return (
    <div className="grid grid-cols-2 border border-grid sm:grid-cols-4" aria-label="Title block">
      <div className={`${cell} border-b border-r`}>
        <div className="text-muted">SHEET</div>
        <div className="text-text">
          {String(sheetNo).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}
        </div>
      </div>
      <div className={`${cell} border-b sm:border-r`}>
        <div className="text-muted">ID</div>
        <div className="text-accent">{code(p.id)}</div>
      </div>
      <div className={`${cell} border-b border-r sm:border-b-0`}>
        <div className="text-muted">VENUE</div>
        <div className="text-text">{p.venue}</div>
      </div>
      <div className={`${cell} border-b sm:border-b-0`}>
        <div className="text-muted">YEAR</div>
        <div className="text-text">{p.year}</div>
      </div>
      <div className={`${cell} col-span-2 border-r sm:col-span-3 sm:border-t`}>
        <div className="text-muted">TITLE</div>
        <div className="text-text">{p.title}</div>
      </div>
      <div className={`${cell} col-span-2 sm:col-span-1 sm:border-t`}>
        <div className="text-muted">STATUS</div>
        <div className={p.award ? 'text-gold' : 'text-text'}>{p.award ?? 'RELEASED'}</div>
      </div>
    </div>
  )
}

export function ProjectSheet({ project, onClose }: { project: Project | null; onClose: () => void }) {
  return (
    <Dialog open={project !== null} onOpenChange={(o) => !o && onClose()}>
      {/* minmax(0,1fr): DialogContent is a grid, and an auto track won't shrink below its widest
          unbreakable label, which pushed the sheet 28px past a phone's edge */}
      <DialogContent className="max-h-[92vh] w-[min(68.75rem,96vw)] max-w-[min(68.75rem,96vw)] grid-cols-[minmax(0,1fr)] overflow-y-auto border-grid bg-ground p-0 text-text sm:max-w-[min(68.75rem,96vw)] sm:rounded-lg">
        {project && (
          <div className="p-6 sm:p-10" style={{ '--pa': flowFor(project).accent } as CSSProperties}>
            <DialogTitle className="sr-only">{project.title}</DialogTitle>
            <DialogDescription className="sr-only">Project sheet with media, overview, tech stack and challenges.</DialogDescription>

            <div className="space-y-5">
              <TitleBlock p={project} />
              <div className="flex flex-wrap gap-1.5">
                {project.tags.map((t) => (
                  <Chip key={t}>{t}</Chip>
                ))}
              </div>
            </div>

            {/* The sheet is laid out to be scanned before it is read. Every sentence the project has is
                still here; each one sits behind a short handle (a step's title, a fix in four words, a
                one-word lead), and whatever can be a figure is one: the flowchart, the strip of parts,
                the numbers. On a phone the diagram keeps a readable width and scrolls sideways rather
                than shrinking its labels to nothing. */}
            <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,38rem)_minmax(0,1fr)]">
              <div className="overflow-x-auto rounded-md border border-grid">
                <FlowCanvas project={project} className="block aspect-[4/3] w-full min-w-[36rem] lg:min-w-0" />
              </div>
              <div>
                <h3 className="eyebrow mb-3">In one line</h3>
                <p className="text-lg leading-snug text-text">{project.gist}</p>
                <Pipeline items={project.details.spine} color="var(--pa)" className="mt-4" />
                <h3 className="eyebrow mb-2.5 mt-6">At a glance</h3>
                <ul className="space-y-2.5">
                  {project.points.map((pt, k) => (
                    <li key={pt} className="grid grid-cols-[5.75rem_minmax(0,1fr)] gap-3 text-[0.875rem] leading-snug text-muted">
                      <span className="pt-0.5 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-[var(--pa)]">{project.pointLeads[k]}</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* the numbers, each drawn as the figure its value suggests */}
            {project.metrics.length > 0 && (
              <dl
                className="mt-7 grid gap-px overflow-hidden rounded-md border border-grid bg-grid max-sm:!grid-cols-1"
                style={{ gridTemplateColumns: `repeat(${Math.min(project.metrics.length, 4)}, minmax(0, 1fr))` }}
              >
                {project.metrics.map((m) => (
                  <div key={m.label} className="bg-ground px-4 py-3.5">
                    <MetricFigure metric={m} color="var(--pa)" />
                  </div>
                ))}
              </dl>
            )}

            {/* how it works: one tile a step, the title first */}
            <section className="mt-8">
              <h3 className="eyebrow mb-3">How it works</h3>
              <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {project.details.approach.map((a, i) => (
                  <li key={a} className="rounded-md border border-grid bg-panel/50 p-4">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-6 min-w-6 place-items-center rounded-sm px-1 font-mono text-[0.6875rem] font-medium text-[var(--pa)]" style={{ background: 'color-mix(in srgb, var(--pa) 16%, transparent)' }}>
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <h4 className="text-[0.9375rem] font-semibold leading-tight text-text">{project.details.steps[i]}</h4>
                    </div>
                    <p className="mt-2.5 text-[0.8125rem] leading-relaxed text-muted">{a}</p>
                  </li>
                ))}
              </ol>
            </section>

            {/* Each hard part is a problem and the thing that solved it, side by side: what went wrong
                on the left, the fix in a few words on the right, and under each the sentence behind it. */}
            {project.details.challenges.length > 0 && (
              <section className="mt-8">
                <h3 className="eyebrow mb-3">Hard parts</h3>
                <div className="space-y-3">
                  {project.details.challenges.map((c) => (
                    <article key={c.title} className="grid overflow-hidden rounded-md border border-grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                      <div className="bg-panel/40 p-4">
                        <div className="flex items-start gap-2.5">
                          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
                          <h4 className="text-[0.9375rem] font-semibold leading-snug text-text">{c.title}</h4>
                        </div>
                        <p className="mt-2 pl-[1.625rem] text-[0.8125rem] leading-relaxed text-muted">{c.problem}</p>
                      </div>
                      <div className="border-t border-grid p-4 md:border-l md:border-t-0" style={{ background: 'color-mix(in srgb, var(--pa) 6%, transparent)' }}>
                        <div className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pa)]" aria-hidden />
                          <h4 className="text-[0.9375rem] font-semibold leading-snug text-[var(--pa)]">{c.fix}</h4>
                        </div>
                        <p className="mt-2 pl-[1.625rem] text-[0.8125rem] leading-relaxed text-text">{c.solution}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            <section className="mt-8">
              <h3 className="eyebrow mb-3">Tech stack</h3>
              <ul className="flex flex-wrap gap-2">
                {project.details.techStack.map((t) => (
                  <li key={t} className="rounded-sm border border-grid bg-panel/50 px-2.5 py-1.5 font-mono text-[0.8125rem] leading-snug text-text">
                    {t}
                  </li>
                ))}
              </ul>
            </section>

            <section className="mt-8">
              <MediaCarousel project={project.details.mediaFolder} primaryColor={ACCENT} title={<h3 className="eyebrow mb-3">Media gallery</h3>} />
            </section>

            {/* Nothing was thrown away — the original write-up is here for anyone who wants it. */}
            <details className="group mt-8 rounded-md border border-grid">
              <summary className="cursor-pointer list-none px-4 py-3 text-sm text-muted transition hover:text-text">
                <span className="eyebrow mr-2 text-accent">Full write-up</span>
                <span className="group-open:hidden">Read the long version</span>
                <span className="hidden group-open:inline">Hide</span>
              </summary>
              <div className="border-t border-grid px-4 py-4">
                <p className="max-w-[72ch] leading-relaxed text-text">{project.description}</p>
                <p className="mt-4 max-w-[72ch] whitespace-pre-line leading-relaxed text-muted">{project.details.fullDescription}</p>
              </div>
            </details>

            <div className="mt-8 flex flex-wrap gap-3 border-t border-grid pt-6">
              {project.links.github !== '#' && (
                <a href={project.links.github} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-md border border-grid px-4 py-2 text-sm text-text transition hover:border-muted pointer-coarse:py-3">
                  <Github className="h-4 w-4" /> View Source Code
                </a>
              )}
              {project.links.demo !== '#' && (
                <a href={project.links.demo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-[#141414] pointer-coarse:py-3">
                  <ExternalLink className="h-4 w-4" /> Live Demo
                </a>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

import { Building2, Calendar } from 'lucide-react'
import { site } from '@/content/site'
import { hackathons } from '@/content/hackathons'
import { Eyebrow } from '../ui/Eyebrow'
import { Chip } from '../ui/Chip'
import { IconByName } from '../ui/IconByName'
import { Panel } from '../ui/Panel'

export function HackathonsSection() {
  // Three cards sit in a row with room to breathe. A fourth makes each column narrow enough that
  // the copy wraps and the row grows over the podiums it is describing, so from four up the cards
  // tighten: smaller type, less padding, and the row is allowed the full width of the frame.
  const tight = hackathons.length > 3
  return (
    <div className={`mx-auto flex h-full flex-col justify-end px-6 pb-24 pt-20 sm:px-10 lg:pb-[var(--hud-bottom)] ${tight ? 'max-w-[96rem]' : 'max-w-7xl'}`}>
      <Eyebrow>ZONE 04 · {site.sections.hackathons.eyebrow}</Eyebrow>
      <h2 className="font-display mt-3 text-5xl font-bold uppercase tracking-wide text-text sm:text-6xl">{site.sections.hackathons.title}</h2>
      <div className={`mt-6 grid gap-3 ${tight ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3 lg:max-w-[65rem]'}`}>
        {hackathons.map((h, i) => {
          const medal = h.accent ?? 'var(--accent)'
          return (
            <Panel key={h.id} className={`beat-acc flex flex-col ${tight ? '!p-5' : ''}`} style={{ '--i': i } as React.CSSProperties}>
              <div className="flex items-center justify-between gap-3">
                <span className={`grid shrink-0 place-items-center rounded-full border ${tight ? 'h-9 w-9' : 'h-11 w-11'}`} style={{ borderColor: medal, color: medal }}>
                  <IconByName name={h.icon} className={tight ? 'h-4 w-4' : 'h-5 w-5'} />
                </span>
                <span className="rounded-sm border px-2 py-0.5 text-right font-mono text-[0.6875rem] uppercase tracking-[0.1em]" style={{ borderColor: medal, color: medal }}>
                  {h.rank}
                </span>
              </div>
              <h3 className={`font-semibold leading-snug text-text ${tight ? 'mt-3.5 text-lg' : 'mt-5 text-xl'}`}>{h.title}</h3>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[0.6875rem] tracking-[0.1em] text-muted">
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3 w-3" /> {h.organizer}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> {h.date}
                </span>
              </div>
              <p className={`flex-1 text-muted ${tight ? 'mt-3 text-[0.8125rem] leading-snug' : 'mt-4 text-[0.9375rem] leading-relaxed'}`}>{h.description}</p>
              <div className={`flex flex-wrap gap-1.5 ${tight ? 'mt-3.5' : 'mt-5'}`}>
                {h.tags.map((t) => (
                  <Chip key={t}>{t}</Chip>
                ))}
              </div>
            </Panel>
          )
        })}
      </div>
    </div>
  )
}

import type { Metric } from '@/content/types'

/**
 * A metric drawn as the figure its value suggests, so it can be taken in without reading:
 * a percentage is a ring, "42 of 44" is a ring with its fraction, "180% → 15%" is a long bar over a
 * short one, a number with a unit is a large numeral. Anything else is shown as written. Nothing is
 * configured per project; the shape is read off the value.
 */
type Shape =
  | { kind: 'ring'; pct: number; from?: number }
  | { kind: 'delta'; before: string; after: string; ratio: number }
  | { kind: 'number'; n: string; unit: string }
  | { kind: 'text' }

const first = (s: string) => parseFloat((s.match(/\d+(?:\.\d+)?/g) ?? ['']).pop() ?? '')

export function shapeOf(value: string): Shape {
  const v = value.trim()
  const delta = v.match(/^(.+?)\s*(?:→|->)\s*(.+)$/)
  if (delta) {
    const a = first(delta[1])
    const b = first(delta[2])
    const ratio = a > 0 && b >= 0 ? Math.min(1, Math.max(0.05, b / a)) : 0.3
    return { kind: 'delta', before: delta[1].trim(), after: delta[2].trim(), ratio }
  }
  const frac = v.match(/^(\d+)\s+of\s+(\d+)$/i)
  if (frac && +frac[2] > 0) return { kind: 'ring', pct: (100 * +frac[1]) / +frac[2] }
  const pct = v.match(/^~?(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*%$/)
  if (pct) return pct[2] ? { kind: 'ring', pct: Math.min(100, +pct[2]), from: +pct[1] } : { kind: 'ring', pct: Math.min(100, +pct[1]) }
  const num = v.match(/^([~≈]?\d+(?:[.,]\d+)?)\s*(°|[a-zA-Zµ][\w/ ]{0,10})?$/)
  if (num && !/^\d+[A-Za-z-]/.test(v.replace(/\s/g, '').replace(/^(\d+(?:[.,]\d+)?)(Hz|ms|cm|mm|m|s|kB|MB|min|fps|px)$/i, ''))) return { kind: 'number', n: num[1], unit: (num[2] ?? '').trim() }
  return { kind: 'text' }
}

function Ring({ pct, from, color, size }: { pct: number; from?: number; color: string; size: number }) {
  const r = size / 2 - 3.5
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.16} strokeWidth={3.5} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={`${(c * pct) / 100} ${c}`} />
      {from !== undefined && (
        // a range: the stretch between its two ends is drawn brighter
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={3.5} strokeDasharray={`${(c * (pct - from)) / 100} ${c}`} strokeDashoffset={-(c * from) / 100} />
      )}
    </svg>
  )
}

export function MetricFigure({ metric, color = 'var(--accent)', compact = false }: { metric: Metric; color?: string; compact?: boolean }) {
  const s = shapeOf(metric.value)
  const label = <dd className={`mt-1 font-mono uppercase leading-tight tracking-[0.08em] text-muted ${compact ? 'text-[0.625rem]' : 'text-[0.6875rem]'}`}>{metric.label}</dd>
  const big = compact ? 'text-[0.9375rem]' : 'text-xl'

  if (s.kind === 'ring')
    return (
      <div className="flex items-center gap-2.5">
        <Ring pct={s.pct} from={s.from} color={color} size={compact ? 30 : 42} />
        <div className="min-w-0">
          <dt className={`font-mono leading-tight ${big}`} style={{ color }}>{metric.value}</dt>
          {label}
        </div>
      </div>
    )
  if (s.kind === 'delta')
    return (
      <div className="min-w-0">
        <dt className="sr-only">{metric.value}</dt>
        <div aria-hidden className={`grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 font-mono ${compact ? 'text-[0.75rem]' : 'text-sm'}`}>
          <span className="text-muted">{s.before}</span>
          <span className="h-1.5 rounded-full bg-muted/40" />
          <span style={{ color }}>{s.after}</span>
          <span className="h-1.5 rounded-full" style={{ background: color, width: `${s.ratio * 100}%` }} />
        </div>
        {label}
      </div>
    )
  if (s.kind === 'number')
    return (
      <div className="min-w-0">
        <dt className="font-mono leading-none" style={{ color }}>
          <span className={compact ? 'text-xl' : 'text-3xl'}>{s.n}</span>
          {s.unit && <span className={`ml-1 ${compact ? 'text-[0.75rem]' : 'text-sm'}`}>{s.unit}</span>}
        </dt>
        {label}
      </div>
    )
  return (
    <div className="min-w-0">
      <dt className={`font-mono leading-tight ${big}`} style={{ color }}>{metric.value}</dt>
      {label}
    </div>
  )
}

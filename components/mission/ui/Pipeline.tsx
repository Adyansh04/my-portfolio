/**
 * The system in one line: its main path as a few names with arrows between them. It is the fastest
 * way to say what a project is made of, and it is what the card shows where a paragraph would go.
 */
export function Pipeline({ items, color = 'var(--accent)', className = '' }: { items: string[]; color?: string; className?: string }) {
  if (!items.length) return null
  return (
    <ol aria-label="How the parts connect" className={`flex flex-wrap items-center gap-x-1 gap-y-1.5 font-mono text-[0.6875rem] leading-5 ${className}`}>
      {items.map((item, i) => {
        const last = i === items.length - 1
        return (
          <li key={item} className="flex items-center gap-1">
            <span
              className="rounded-sm border px-1.5 text-text"
              style={last ? { borderColor: color, color, background: `color-mix(in srgb, ${color} 14%, transparent)` } : { borderColor: 'color-mix(in srgb, var(--grid) 100%, transparent)' }}
            >
              {item}
            </span>
            {!last && (
              <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden className="shrink-0">
                <path d="M0 4h9M6.5 1.2 9.5 4 6.5 6.8" fill="none" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </li>
        )
      })}
    </ol>
  )
}

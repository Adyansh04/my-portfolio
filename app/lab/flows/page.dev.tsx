'use client'

import { projects } from '@/content/projects'
import { FlowCanvas } from '@/components/flow/FlowCanvas'

/** Development only: every project's flowchart on one page, for checking them side by side. */
export default function FlowLab() {
  const only = typeof window !== 'undefined' ? new URLSearchParams(location.search).get('only') : null
  const list = only ? projects.filter((p) => only.split(',').includes(p.details.mediaFolder)) : projects
  return (
    <main className="min-h-screen bg-ground p-4">
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${only ? Math.min(2, list.length) : 3}, minmax(0, 1fr))` }}>
        {list.map((p) => (
          <FlowCanvas key={p.id} project={p} className="aspect-[4/3] w-full rounded-md border border-grid" />
        ))}
      </div>
    </main>
  )
}

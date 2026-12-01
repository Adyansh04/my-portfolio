'use client'

import { useEffect, useRef } from 'react'
import { FLOWS, fallbackFlow } from '@/content/flows'
import type { Project } from '@/content/types'
import { FLOW_H, FLOW_W, drawFlow, layoutFlow, resetFlowFonts } from '@/lib/flow/draw'

const code = (id: number) => `PRJ-${String(id).padStart(3, '0')}`
export const flowFor = (p: Project) => FLOWS[p.details.mediaFolder] ?? fallbackFlow(p.title.split(/[(:]/)[0].trim(), p.details.techStack)

/**
 * A project's architecture flowchart as an element. It animates only while it is on screen, at
 * 30 frames a second, and not at all for someone who has asked for reduced motion: they get the
 * complete diagram, at rest.
 */
export function FlowCanvas({ project, className }: { project: Project; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    // twice the logical size, so the labels stay sharp on a dense display
    canvas.width = FLOW_W * 2
    canvas.height = FLOW_H * 2
    let layout = layoutFlow(flowFor(project), code(project.id))
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let visible = true
    let last = 0
    const t0 = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!visible || now - last < 33) return
      last = now
      drawFlow(ctx, layout, (now - t0) / 1000 + 0.001)
    }
    drawFlow(ctx, layout, 0)
    if (!still) raf = requestAnimationFrame(frame)
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(canvas)
    // the first frame may have been measured with a fallback face; redo it with the real one
    let alive = true
    document.fonts?.ready.then(() => {
      if (!alive) return
      resetFlowFonts()
      layout = layoutFlow(flowFor(project), code(project.id))
      drawFlow(ctx, layout, 0)
    })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      io.disconnect()
    }
  }, [project])
  return <canvas ref={ref} className={className} role="img" aria-label={`${project.title}: ${flowFor(project).caption}. A flowchart of how data moves through the project.`} />
}

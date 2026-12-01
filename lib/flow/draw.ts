/**
 * Draws a project's architecture flowchart on a 2D canvas.
 *
 * This replaces the animated SVG posters. Those were React trees animated by framer-motion,
 * serialised and rasterised again for every frame of every panel, which is why a panel often sat
 * black for seconds after it came into view. A flowchart here is a few rounded rectangles and
 * polylines drawn straight to a canvas: the first frame is complete the moment it is asked for, and
 * a frame of animation is two blits, a dozen strokes and a dozen dots.
 *
 * The same function feeds the hologram panel in the hall (as a texture) and the project sheet (as
 * an element), so the two can never disagree.
 */
import type { Flow, FlowNode } from '@/content/flows'

export const FLOW_W = 800
export const FLOW_H = 600

const GRID_W = 12
const GRID_H = 7
const MX = 22
const TOP = 62
const BOTTOM = 18
const UX = (FLOW_W - MX * 2) / GRID_W
const UY = (FLOW_H - TOP - BOTTOM) / GRID_H
const NODE_W = 2.8
const NODE_H = 1.06

const BG = '#0a0f15'
const PANEL = '#111822'
const TEXT = '#e9eef3'
const MUTED = '#8a94a6'
const LINE = '#33404f'

type Pt = [number, number]
interface Box {
  node: FlowNode
  cx: number
  cy: number
  hw: number
  hh: number
}
interface Edge {
  pts: Pt[]
  len: number
  /** loop-time the packet leaves and arrives, both 0..1 */
  t0: number
  t1: number
  dashed: boolean
  label?: string
}
export interface FlowLayout {
  flow: Flow
  boxes: Box[]
  edges: Edge[]
  /** seconds for one packet to cross the whole diagram */
  period: number
  /** everything that never changes, drawn once: [background, nodes] */
  layers: [HTMLCanvasElement, HTMLCanvasElement] | null
  code: string
}

let fontCache: { mono: string; display: string } | null = null
/** next/font serves the faces under generated family names; the CSS variables are the only way to them */
function fonts() {
  if (fontCache) return fontCache
  const css = getComputedStyle(document.documentElement)
  const mono = css.getPropertyValue('--font-mono').trim() || 'ui-monospace, monospace'
  const display = css.getPropertyValue('--font-display').trim() || 'Impact, sans-serif'
  fontCache = { mono, display }
  return fontCache
}
/** Call once the web fonts have arrived, so the next draw measures with the real faces. */
export function resetFlowFonts() {
  fontCache = null
}

const px = (x: number) => MX + x * UX
const py = (y: number) => TOP + y * UY

function polyLen(pts: Pt[]) {
  let l = 0
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  return l
}
function along(pts: Pt[], d: number): Pt {
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    if (d <= l || i === pts.length - 1) {
      const u = l ? Math.min(1, d / l) : 0
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]
    }
    d -= l
  }
  return pts[pts.length - 1]
}

/** Orthogonal route between two boxes. The bend is chosen from how they sit, unless the edge says. */
function route(a: Box, b: Box, bend?: string): Pt[] {
  const dx = b.cx - a.cx
  const dy = b.cy - a.cy
  const sx = Math.sign(dx) || 1
  const sy = Math.sign(dy) || 1
  const gap = 3
  if (Math.abs(dy) < 6 && !bend) return [[a.cx + sx * (a.hw + gap), a.cy], [b.cx - sx * (b.hw + gap + 5), b.cy]]
  if (Math.abs(dx) < 6 && !bend) return [[a.cx, a.cy + sy * (a.hh + gap)], [b.cx, b.cy - sy * (b.hh + gap + 5)]]
  const mode = bend ?? (Math.abs(dx) * 0.8 >= Math.abs(dy) ? 'h' : 'v')
  if (mode === 'h') {
    const x0 = a.cx + sx * (a.hw + gap)
    const x1 = b.cx - sx * (b.hw + gap + 5)
    const mid = (x0 + x1) / 2
    return [[x0, a.cy], [mid, a.cy], [mid, b.cy], [x1, b.cy]]
  }
  if (mode === 'v') {
    const y0 = a.cy + sy * (a.hh + gap)
    const y1 = b.cy - sy * (b.hh + gap + 5)
    const mid = (y0 + y1) / 2
    return [[a.cx, y0], [a.cx, mid], [b.cx, mid], [b.cx, y1]]
  }
  if (mode === 'hv') return [[a.cx + sx * (a.hw + gap), a.cy], [b.cx, a.cy], [b.cx, b.cy - sy * (b.hh + gap + 5)]]
  // 'vh'
  return [[a.cx, a.cy + sy * (a.hh + gap)], [a.cx, b.cy], [b.cx - sx * (b.hw + gap + 5), b.cy]]
}

export function layoutFlow(flow: Flow, code = ''): FlowLayout {
  const boxes: Box[] = flow.nodes.map((node) => ({
    node,
    cx: px(node.x),
    cy: py(node.y),
    hw: ((node.w ?? NODE_W) * UX) / 2,
    hh: ((node.h ?? NODE_H) * UY) / 2,
  }))
  const at = new Map(flow.nodes.map((n, i) => [n.id, i]))
  const n = flow.nodes.length
  const edges: Edge[] = flow.edges.map((e) => {
    const ia = at.get(e.a)
    const ib = at.get(e.b)
    if (ia === undefined || ib === undefined) throw new Error(`flow "${flow.caption}": edge ${e.a} -> ${e.b} names a node that does not exist`)
    const pts = route(boxes[ia], boxes[ib], e.bend)
    // the packet leaves a node when the wave lights it and arrives as the next lights; an edge
    // that runs backwards (a feedback loop) just takes one step
    const t0 = ia / n
    const t1 = ib > ia ? ib / n : t0 + 1 / n
    return { pts, len: polyLen(pts), t0, t1, dashed: !!e.dashed, label: e.label }
  })
  return { flow, boxes, edges, period: Math.max(5, n * 0.75), layers: null, code }
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2))
}

/** Each kind of node has its own outline, so a diagram can be read by shape before any label. */
function nodePath(ctx: CanvasRenderingContext2D, b: Box) {
  const { cx, cy, hw, hh } = b
  const x = cx - hw
  const y = cy - hh
  const w = hw * 2
  const h = hh * 2
  switch (b.node.kind) {
    case 'pill':
    case 'human':
      rounded(ctx, x, y, w, h, h / 2)
      break
    case 'model': {
      // a hexagon: where something is learned or inferred
      const k = Math.min(16, hh * 0.7)
      ctx.beginPath()
      ctx.moveTo(x + k, y)
      ctx.lineTo(x + w - k, y)
      ctx.lineTo(x + w, cy)
      ctx.lineTo(x + w - k, y + h)
      ctx.lineTo(x + k, y + h)
      ctx.lineTo(x, cy)
      ctx.closePath()
      break
    }
    case 'robot': {
      // chamfered corners: hardware
      const k = 9
      ctx.beginPath()
      ctx.moveTo(x + k, y)
      ctx.lineTo(x + w - k, y)
      ctx.lineTo(x + w, y + k)
      ctx.lineTo(x + w, y + h - k)
      ctx.lineTo(x + w - k, y + h)
      ctx.lineTo(x + k, y + h)
      ctx.lineTo(x, y + h - k)
      ctx.lineTo(x, y + k)
      ctx.closePath()
      break
    }
    default:
      rounded(ctx, x, y, w, h, 7)
  }
}

function fit(ctx: CanvasRenderingContext2D, text: string, weight: string, size: number, family: string, max: number) {
  let s = size
  ctx.font = `${weight} ${s}px ${family}`
  while (ctx.measureText(text).width > max && s > size * 0.68) {
    s -= 0.5
    ctx.font = `${weight} ${s}px ${family}`
  }
  return s
}

function drawNode(ctx: CanvasRenderingContext2D, b: Box, flow: Flow) {
  const { mono } = fonts()
  const { node, cx, cy, hw, hh } = b
  const hard = node.kind === 'robot'
  const soft = node.kind === 'sensor' || node.kind === 'human' || node.kind === 'pill'
  const stroke = node.kind === 'model' || node.kind === 'store' ? flow.data : hard || !soft ? flow.accent : MUTED
  nodePath(ctx, b)
  ctx.fillStyle = PANEL
  ctx.fill()
  if (hard) {
    ctx.globalAlpha = 0.16
    ctx.fillStyle = flow.accent
    ctx.fill()
    ctx.globalAlpha = 1
  }
  ctx.lineWidth = hard ? 2.2 : 1.5
  ctx.strokeStyle = stroke
  ctx.globalAlpha = soft ? 0.75 : 0.9
  ctx.stroke()
  ctx.globalAlpha = 1
  if (node.kind === 'store') {
    // a second rule along the bottom: something that is kept
    ctx.beginPath()
    ctx.moveTo(cx - hw + 8, cy + hh - 5)
    ctx.lineTo(cx + hw - 8, cy + hh - 5)
    ctx.strokeStyle = flow.data
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  let left = cx - hw + 11
  let room = hw * 2 - 20
  if (node.kind === 'sensor' || node.kind === 'human') {
    // a small mark on the left: a lens for a sensor, a head for a person
    ctx.beginPath()
    ctx.arc(cx - hw + 15, cy, node.kind === 'sensor' ? 5.5 : 4.5, 0, Math.PI * 2)
    ctx.strokeStyle = node.kind === 'sensor' ? flow.data : TEXT
    ctx.lineWidth = 1.5
    ctx.stroke()
    if (node.kind === 'sensor') {
      ctx.beginPath()
      ctx.arc(cx - hw + 15, cy, 1.6, 0, Math.PI * 2)
      ctx.fillStyle = flow.data
      ctx.fill()
    }
    left += 16
    room -= 16
  }
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const twoLines = !!node.sub
  fit(ctx, node.label, '600', 17.5, mono, room)
  ctx.fillStyle = TEXT
  const lw = ctx.measureText(node.label).width
  const centred = node.kind !== 'sensor' && node.kind !== 'human'
  ctx.fillText(node.label, centred ? cx - lw / 2 : left, twoLines ? cy - 9.5 : cy + 0.5)
  if (node.sub) {
    fit(ctx, node.sub, '400', 13, mono, room)
    ctx.fillStyle = MUTED
    const sw = ctx.measureText(node.sub).width
    ctx.fillText(node.sub, centred ? cx - sw / 2 : left, cy + 12)
  }
}

function trace(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length - 1; i++) ctx.arcTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 9)
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1])
}

function arrow(ctx: CanvasRenderingContext2D, pts: Pt[], color: string) {
  const [x1, y1] = pts[pts.length - 1]
  const [x0, y0] = pts[pts.length - 2]
  const a = Math.atan2(y1 - y0, x1 - x0)
  ctx.beginPath()
  ctx.moveTo(x1 + Math.cos(a) * 6, y1 + Math.sin(a) * 6)
  ctx.lineTo(x1 - Math.cos(a - 0.5) * 7, y1 - Math.sin(a - 0.5) * 7)
  ctx.lineTo(x1 - Math.cos(a + 0.5) * 7, y1 - Math.sin(a + 0.5) * 7)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function buildLayers(layout: FlowLayout): [HTMLCanvasElement, HTMLCanvasElement] {
  const { flow } = layout
  const { mono, display } = fonts()
  const make = () => {
    const c = document.createElement('canvas')
    c.width = FLOW_W
    c.height = FLOW_H
    return c
  }
  const back = make()
  let ctx = back.getContext('2d')!
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, FLOW_W, FLOW_H)
  // drafting dots
  ctx.fillStyle = 'rgba(255,255,255,0.045)'
  for (let y = TOP + 6; y < FLOW_H - 8; y += 22) for (let x = MX; x < FLOW_W - MX + 1; x += 22) ctx.fillRect(x, y, 1.4, 1.4)
  // header: what this is a diagram of, and whose
  ctx.fillStyle = flow.accent
  ctx.fillRect(MX, 22, 5, 20)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.font = `700 22px ${display}`
  ctx.fillStyle = TEXT
  ctx.fillText(flow.caption.toUpperCase(), MX + 15, 33)
  ctx.font = `500 12px ${mono}`
  ctx.fillStyle = MUTED
  ctx.textAlign = 'right'
  ctx.fillText(`${layout.code ? layout.code + '  ·  ' : ''}DATA FLOW`, FLOW_W - MX, 33)
  ctx.strokeStyle = LINE
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(MX, 50.5)
  ctx.lineTo(FLOW_W - MX, 50.5)
  ctx.stroke()
  // corner ticks
  ctx.strokeStyle = flow.accent
  ctx.globalAlpha = 0.7
  ctx.lineWidth = 2
  for (const [x, y, sx, sy] of [[8, 8, 1, 1], [FLOW_W - 8, 8, -1, 1], [8, FLOW_H - 8, 1, -1], [FLOW_W - 8, FLOW_H - 8, -1, -1]] as const) {
    ctx.beginPath()
    ctx.moveTo(x + sx * 16, y)
    ctx.lineTo(x, y)
    ctx.lineTo(x, y + sy * 16)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  const front = make()
  ctx = front.getContext('2d')!
  for (const b of layout.boxes) drawNode(ctx, b, flow)
  // edge labels sit on the node layer so they stay crisp over the moving dashes
  ctx.font = `500 12px ${mono}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const e of layout.edges) {
    if (!e.label) continue
    const [x, y] = along(e.pts, e.len / 2)
    const w = ctx.measureText(e.label).width + 10
    ctx.fillStyle = BG
    ctx.fillRect(x - w / 2, y - 8, w, 16)
    ctx.fillStyle = flow.data
    ctx.fillText(e.label, x, y + 0.5)
  }
  return [back, front]
}

/**
 * One frame. `t` is seconds; at t = 0 the diagram is complete and at rest, so a panel that is not
 * animating still shows the whole thing.
 */
export function drawFlow(ctx: CanvasRenderingContext2D, layout: FlowLayout, t: number) {
  if (!layout.layers) layout.layers = buildLayers(layout)
  const { flow, edges, boxes } = layout
  const tau = (t / layout.period) % 1
  ctx.setTransform(ctx.canvas.width / FLOW_W, 0, 0, ctx.canvas.height / FLOW_H, 0, 0)
  ctx.drawImage(layout.layers[0], 0, 0)

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const e of edges) {
    trace(ctx, e.pts)
    ctx.setLineDash(e.dashed ? [3, 6] : [])
    ctx.strokeStyle = LINE
    ctx.lineWidth = 1.6
    ctx.stroke()
    // a slow drift of dashes along every wire, in the direction the data goes
    trace(ctx, e.pts)
    ctx.setLineDash([5, 13])
    ctx.lineDashOffset = -t * 26
    ctx.strokeStyle = flow.data
    ctx.globalAlpha = 0.5
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.setLineDash([])
    ctx.lineDashOffset = 0
    arrow(ctx, e.pts, flow.data)
  }
  // the packet: one bright dot per wire, timed so that it walks the diagram in order
  if (t > 0)
    for (const e of edges) {
      const u = (((tau - e.t0) % 1) + 1) % 1 / (e.t1 - e.t0)
      if (u < 0 || u > 1) continue
      const [x, y] = along(e.pts, u * e.len)
      ctx.beginPath()
      ctx.arc(x, y, 9, 0, Math.PI * 2)
      ctx.fillStyle = flow.data
      ctx.globalAlpha = 0.22
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.beginPath()
      ctx.arc(x, y, 3.6, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
    }

  ctx.drawImage(layout.layers[1], 0, 0)

  // each node lights as the wave reaches it
  if (t > 0) {
    const n = boxes.length
    for (let i = 0; i < n; i++) {
      const d = Math.abs(((tau - i / n + 1.5) % 1) - 0.5) * n
      const g = Math.max(0, 1 - d * 0.9)
      if (g < 0.03) continue
      nodePath(ctx, boxes[i])
      ctx.strokeStyle = flow.accent
      ctx.lineWidth = 2.6
      ctx.globalAlpha = g
      ctx.stroke()
      ctx.fillStyle = flow.accent
      ctx.globalAlpha = g * 0.1
      ctx.fill()
      ctx.globalAlpha = 1
    }
  }
}

'use client'

import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { PLACARDS } from '@/lib/mission/facility'
import { experiences } from '@/content/experience'
import { mission } from '@/lib/mission/store'
import { asset } from '@/lib/base-path'
import { Exhibit } from '../shell/Exhibit'

// Each entry in content/experience.ts names its own logo file (public/logos) and whether it needs a
// dark plate. The extension is part of the name: probing png-then-svg worked, but filled the console
// with 404s that hid real errors.
const W = 1024
const H = 512
/** with no logo: the first all-caps word (WZL, VIIT), else the first two letters */
const initials = (company: string) => company.match(/\b[A-Z]{2,}\b/)?.[0] ?? company.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()

function drawPlacard(ctx: CanvasRenderingContext2D, i: number, logo: HTMLImageElement | null) {
  const e = experiences[i]
  const darkPlate = e.logoOnDark === true
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#0d1117'
  ctx.fillRect(0, 0, W, H)
  const mono = (size: number, weight = '500') => `${weight} ${size}px "IBM Plex Mono", ui-monospace, monospace`
  ctx.textBaseline = 'top'
  // logo plate (white, since most marks are designed for light grounds)
  ctx.fillStyle = darkPlate ? '#1b222c' : '#f2f4f6'
  ctx.beginPath()
  ctx.roundRect(40, 40, 300, 300, 18)
  ctx.fill()
  if (logo) {
    const pad = 30
    const iw = logo.naturalWidth || logo.width || 300
    const ih = logo.naturalHeight || logo.height || 150
    const s = Math.min((300 - pad * 2) / iw, (300 - pad * 2) / ih)
    const lw = iw * s
    const lh = ih * s
    ctx.drawImage(logo, 40 + (300 - lw) / 2, 40 + (300 - lh) / 2, lw, lh)
  } else {
    ctx.fillStyle = '#0d1117'
    ctx.font = `700 96px "Big Shoulders", Impact, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillText(initials(e.company), 190, 150)
    ctx.textAlign = 'left'
  }
  ctx.fillStyle = '#ff7a1a'
  ctx.font = mono(26)
  ctx.fillText(e.period.toUpperCase(), 380, 52)
  ctx.fillStyle = '#e9eef3'
  ctx.font = `700 52px "Big Shoulders", Impact, sans-serif`
  const words = e.company.toUpperCase().split(' ')
  let line = ''
  let y = 96
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > 590 && line) {
      ctx.fillText(line, 380, y)
      y += 56
      line = w
    } else line = test
  }
  ctx.fillText(line, 380, y)
  y += 70
  ctx.fillStyle = '#c9d1db'
  ctx.font = mono(26, '600')
  ctx.fillText(e.title, 380, y)
  ctx.fillStyle = '#8a94a6'
  ctx.font = mono(22)
  ctx.fillText(e.location, 380, y + 40)
  // highlights
  e.highlights.forEach((h, k) => {
    const hx = 380 + k * 300
    ctx.fillStyle = '#8a94a6'
    ctx.font = mono(18)
    ctx.fillText(h.label.toUpperCase(), hx, 300)
    ctx.fillStyle = '#ff7a1a'
    ctx.font = mono(30, '600')
    ctx.fillText(h.metric, hx, 326)
  })
  // badges
  let bx = 40
  ctx.font = mono(20)
  e.badges.forEach((b) => {
    const tw = ctx.measureText(b).width + 28
    ctx.strokeStyle = 'rgba(138,148,166,0.6)'
    ctx.strokeRect(bx + 0.5, 400.5, tw, 40)
    ctx.fillStyle = '#c9d1db'
    ctx.fillText(b, bx + 14, 410)
    bx += tw + 12
  })
}

function Placard({ index }: { index: number }) {
  const p = PLACARDS[index]
  const e = experiences[index]
  const canvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    return c
  }, [])
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [canvas])
  const face = useMemo(() => new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }), [texture])
  const bar = useRef<THREE.MeshBasicMaterial>(null)
  const level = useRef(0.18)

  useEffect(() => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    drawPlacard(ctx, index, null)
    texture.needsUpdate = true
    const slug = e.logo
    if (!slug) return
    const img = new Image()
    img.onload = () => {
      drawPlacard(ctx, index, img)
      texture.needsUpdate = true
    }
    img.src = asset(`/logos/${slug}`)
  }, [canvas, texture, index, e.logo])

  useFrame((_, dt) => {
    const on = mission.zone === 2 && mission.beat === index ? 1 : 0.12
    level.current += (on - level.current) * Math.min(1, dt * 4)
    // over 1 at full strength, so the bar blooms when its role is the one being talked about
    if (bar.current) bar.current.color.setRGB(2.6 * level.current, 0.94 * level.current, 0.16 * level.current)
  })

  // On a wall arm, swung toward the approaching camera (it trails the robot, so it comes from -z)
  // and tipped back a little, because the camera looks down on it. The group origin is the pivot.
  const yaw = p.side === 1 ? Math.atan2(-0.78, -0.62) : Math.atan2(0.78, -0.62)
  const px = p.x - p.side * 0.5
  return (
    <group position={[px, 1.6, p.z]}>
      <Suspense fallback={null}>
        <Exhibit name="placard_arm" rotation-y={p.side === 1 ? 0 : Math.PI} />
      </Suspense>
      <group rotation-y={yaw}>
        <group rotation-x={-0.1}>
          <Suspense fallback={null}>
            <Exhibit name="placard" />
          </Suspense>
          <mesh position={[0, 0, 0.1235]} material={face}>
            <planeGeometry args={[1.62, 0.82]} />
          </mesh>
          {/* the lit edge under the glass */}
          <mesh position={[0, -0.452, 0.118]}>
            <boxGeometry args={[1.5, 0.01, 0.012]} />
            <meshBasicMaterial ref={bar} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/** The experience corridor: one angled placard per role, with the company logo, in content order. */
export function Zone2Experience() {
  return (
    <group>
      {PLACARDS.map((_, i) => (
        <Placard key={i} index={i} />
      ))}
    </group>
  )
}

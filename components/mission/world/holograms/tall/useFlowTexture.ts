'use client'

import { useEffect, useMemo, type RefObject } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { projects } from '@/content/projects'
import { FLOW_H, FLOW_W, drawFlow, layoutFlow, resetFlowFonts } from '@/lib/flow/draw'
import { flowFor } from '@/components/flow/FlowCanvas'
import { useHologram } from '../HologramFrame'

const code = (id: number) => `PRJ-${String(id).padStart(3, '0')}`

/**
 * The flowchart of one project as a texture for its hologram panel.
 *
 * The complete diagram is drawn the moment the panel mounts, so there is never an empty screen. It
 * then animates at full rate only while its project is the one being talked about; the panels to
 * either side tick over a few times a second, enough to look alive, and anything further off holds
 * its last frame. Each frame costs one small canvas upload.
 */
export function useFlowTexture(projectKey: string, anchor: RefObject<THREE.Object3D | null>) {
  const holo = useHologram()
  const state = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = FLOW_W
    canvas.height = FLOW_H
    const ctx = canvas.getContext('2d')!
    const project = projects.find((p) => p.details.mediaFolder === projectKey) ?? projects[0]
    const make = () => layoutFlow(flowFor(project), code(project.id))
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    // it is redrawn often and seen at about its own size: mip chains would be rebuilt on every upload
    texture.generateMipmaps = false
    texture.minFilter = THREE.LinearFilter
    texture.anisotropy = 4
    const s = { ctx, texture, make, layout: make(), t: 0, since: 1 }
    drawFlow(ctx, s.layout, 0)
    return s
  }, [projectKey])

  useEffect(() => {
    let alive = true
    document.fonts?.ready.then(() => {
      if (!alive) return
      resetFlowFonts()
      state.layout = state.make()
      drawFlow(state.ctx, state.layout, state.t)
      state.texture.needsUpdate = true
    })
    return () => {
      alive = false
      state.texture.dispose()
    }
  }, [state])

  useFrame(({ camera }, dt) => {
    const d = Math.min(0.05, dt || 0.016)
    let rate = 0
    if (holo) {
      if (holo.near.current) rate = holo.active.current > 0.85 ? 30 : 4
    } else if (anchor.current) {
      // outside the hall (the lab page): animate whatever is close
      rate = anchor.current.getWorldPosition(new THREE.Vector3()).distanceTo(camera.position) < 14 ? 30 : 0
    }
    if (!rate) return
    state.t += d
    state.since += d
    if (state.since < 1 / rate) return
    state.since = 0
    drawFlow(state.ctx, state.layout, state.t)
    state.texture.needsUpdate = true
  })

  return state.texture
}

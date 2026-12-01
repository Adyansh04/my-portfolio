'use client'

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useFrame, useLoader } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { asset } from '@/lib/base-path'
import meta from '@/lib/mission/world-meta.json'
import { BOUNDS, CELL, GRID_COLS, GRID_ROWS, HALL, ROOMS, ROOM_HEIGHT } from '@/lib/mission/facility'
import { computeReveal } from '@/lib/mission/reveal'
import { missionT } from '@/lib/mission/path'
import { mission } from '@/lib/mission/store'
import { DRIFT_VECTOR, driftAmount } from '@/lib/mission/drift'
import { PANELS, baked, bakeScale, emitter, floorExtra, type BakedSpec } from './baked'

/**
 * The building: floors, walls, roofs, structure, racking and fittings, as modelled and lit in
 * Blender (scripts/blender/world). One GLB and one lightmap per room, so a room that is out of view
 * is not drawn, and nothing in here is lit at runtime.
 */
const IDS = ROOMS.map((r) => r.id)
const DRACO = asset('/draco/')
const model = (id: string) => asset(`/world/${id}.glb?v=${meta.version}`)
const lightmap = (id: string) => asset(`/world/${id}-lm.webp?v=${meta.version}`)

/** Overall exposure of the stored light. The bake is physically scaled; this sets the mood. */
const EXPOSURE = 0.8

/**
 * One entry per material name in the GLBs. `albedo` is the colour the path tracer bounced light
 * off (MATS in scripts/blender/world/build.py): keep the two in step, or the stored bounce light
 * will be the wrong colour for the surface it lands on.
 */
const SPEC: Record<string, BakedSpec> = {
  floor: { set: 'concrete', scale: 2.6, albedo: [0.17, 0.18, 0.195], roughness: 0.92, normalScale: 0.22, env: 1.0, contrast: 0.4 },
  wall: { set: 'panel', scale: 1.44, albedo: [0.2, 0.225, 0.265], roughness: 1.0, metalness: 0.25, normalScale: 0.8, env: 0.7 },
  wall_hi: { set: 'deck', scale: 1.5, albedo: [0.075, 0.085, 0.105], roughness: 1.0, metalness: 0.3, normalScale: 1.1, env: 0.5 },
  deck: { set: 'deck', scale: 1.2, albedo: [0.06, 0.07, 0.085], roughness: 1.05, metalness: 0.3, normalScale: 1.3, env: 0.4 },
  paint_orange: { set: 'concrete', scale: 2.6, albedo: [0.85, 0.3, 0.04], roughness: 0.95, normalScale: 0.35, env: 0.5 },
  paint_white: { set: 'concrete', scale: 2.6, albedo: [0.62, 0.64, 0.66], roughness: 0.95, normalScale: 0.35, env: 0.5 },
  paint_dark: { set: 'concrete', scale: 2.6, albedo: [0.05, 0.06, 0.075], roughness: 0.9, normalScale: 0.35, env: 0.6 },
  paint_cyan: { set: 'concrete', scale: 2.6, albedo: [0.1, 0.48, 0.62], roughness: 0.95, normalScale: 0.35, env: 0.5 },
  pad: { set: 'rubber', scale: 0.8, albedo: [0.045, 0.05, 0.06], roughness: 1.0, normalScale: 0.9, env: 0.6 },
  steel: { set: 'steel', scale: 0.6, albedo: [0.36, 0.385, 0.42], roughness: 0.8, metalness: 0.6, normalScale: 0.6 },
  galv: { set: 'steel', scale: 0.6, albedo: [0.44, 0.46, 0.48], roughness: 0.7, metalness: 0.7, normalScale: 0.5 },
  struct: { set: 'steel', scale: 0.6, albedo: [0.105, 0.125, 0.16], roughness: 1.0, metalness: 0.3, normalScale: 0.5, env: 0.8 },
  rack: { set: 'steel', scale: 0.6, albedo: [0.06, 0.115, 0.235], roughness: 1.0, metalness: 0.25, normalScale: 0.4, env: 0.8 },
  safety: { set: 'steel', scale: 0.6, albedo: [0.78, 0.5, 0.06], roughness: 1.0, metalness: 0.15, normalScale: 0.4, env: 0.7 },
  safety2: { set: 'steel', scale: 0.6, albedo: [0.8, 0.27, 0.035], roughness: 1.0, metalness: 0.15, normalScale: 0.4, env: 0.7 },
  red: { set: 'steel', scale: 0.6, albedo: [0.47, 0.055, 0.05], roughness: 0.9, metalness: 0.15, normalScale: 0.3, env: 0.9 },
  dark: { set: 'rubber', scale: 0.5, albedo: [0.055, 0.062, 0.075], roughness: 0.85, normalScale: 0.5, env: 0.9 },
  rubber: { set: 'rubber', scale: 0.4, albedo: [0.03, 0.03, 0.034], roughness: 1.0, normalScale: 1.0, env: 0.6 },
  crate_a: { set: 'crate', scale: 0.4, albedo: [0.12, 0.185, 0.29], roughness: 1.0, normalScale: 1.0, env: 0.8 },
  crate_b: { set: 'crate', scale: 0.4, albedo: [0.27, 0.29, 0.31], roughness: 1.0, normalScale: 1.0, env: 0.8 },
  crate_c: { set: 'crate', scale: 0.4, albedo: [0.62, 0.27, 0.05], roughness: 1.0, normalScale: 1.0, env: 0.8 },
  carton: { albedo: [0.42, 0.3, 0.17], roughness: 0.92, env: 0.5 },
  wrap: { albedo: [0.5, 0.55, 0.6], roughness: 0.35, env: 1.2 },
  wood: { albedo: [0.37, 0.27, 0.16], roughness: 0.9, env: 0.5 },
  white: { albedo: [0.8, 0.8, 0.78], roughness: 0.8, env: 0.5 },
  archive: { albedo: [0.085, 0.1, 0.13], roughness: 0.85, env: 0.6 },
  archive2: { albedo: [0.16, 0.19, 0.24], roughness: 0.85, env: 0.6 },
  exterior: { albedo: [0.05, 0.058, 0.07], roughness: 0.9, env: 0.4 },
  roof: { albedo: [0.07, 0.078, 0.09], roughness: 0.95, env: 0.3 },
}
/** [colour, brightness]. Over 1 so the bloom pass picks them up as light. */
const EMIT: Record<string, [[number, number, number], number]> = {
  lens: [[0.8, 0.9, 1.0], 2.6],
  accent: [[1.0, 0.36, 0.06], 2.4],
}

type Kind = 'lm' | 'lmtop' | 'decal' | 'detail' | 'top' | 'exterior'
function kindOf(o: THREE.Object3D): Kind | null {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    if (/^exterior/.test(p.name)) return 'exterior'
    const m = /_(lmtop|lm|decal|detail|top)(_\d+)?$/.exec(p.name)
    if (m) return m[1] as Kind
  }
  return null
}

export function Shell() {
  const gltfs = useGLTF(IDS.map(model), DRACO)
  const maps = useLoader(THREE.TextureLoader, IDS.map(lightmap))

  const { root, floor, fades, tops } = useMemo(() => {
    const reveal = computeReveal()
    const seen = new THREE.DataTexture(reveal.seenAt, GRID_COLS, GRID_ROWS, THREE.RedFormat, THREE.FloatType)
    seen.minFilter = seen.magFilter = THREE.NearestFilter
    seen.needsUpdate = true
    const floor = floorExtra(seen, [BOUNDS.minX, BOUNDS.minZ], [GRID_COLS * CELL, GRID_ROWS * CELL], CELL)
    // two roof heights, so two fades: the hall's roof goes later than everyone else's
    const fades = { low: { value: 1 }, hall: { value: 1 } }
    const tops: { low: THREE.Object3D[]; hall: THREE.Object3D[] } = { low: [], hall: [] }
    const vertexLit = new Map<string, THREE.Material>()
    const root = new THREE.Group()
    root.name = 'shell'

    gltfs.forEach((gltf, i) => {
      const id = IDS[i]
      const lm = maps[i]
      lm.colorSpace = THREE.SRGBColorSpace
      lm.flipY = false // glTF UVs count from the top of the image
      lm.channel = 1
      lm.anisotropy = 4
      lm.needsUpdate = true
      const which = id === 'projects' ? 'hall' : 'low'
      const lit = new Map<string, THREE.Material>()

      // Build our own meshes over the loaded geometry rather than adopting gltf.scene: the loader
      // caches that scene, and React runs this memo twice in development, so re-parenting it
      // would leave whichever root is kept with nothing in it.
      gltf.scene.updateMatrixWorld(true)
      gltf.scene.traverse((o) => {
        const src = o as THREE.Mesh
        if (!src.isMesh) return
        const kind = kindOf(src)
        const name = (src.material as THREE.Material).name
        if (!kind) return
        const roof = kind === 'top' || kind === 'lmtop'
        const fade = roof ? fades[which] : undefined
        let material: THREE.Material
        if (EMIT[name]) {
          const key = `${name}|${fade ? which : ''}`
          if (!vertexLit.has(key)) vertexLit.set(key, emitter(EMIT[name][0], EMIT[name][1], fade))
          material = vertexLit.get(key)!
        } else {
          const spec = SPEC[name]
          if (!spec) {
            console.warn(`shell: no material for "${name}" in ${id}`)
            return
          }
          if (kind === 'lm' || kind === 'lmtop' || kind === 'decal') {
            if (!lit.has(name)) {
              const onFloor = kind === 'decal' || name === 'floor'
              lit.set(name, baked(spec, { lightMap: lm, lightMapScale: meta.lmMax, fade, decal: kind === 'decal', extra: onFloor ? floor : name === 'wall' ? PANELS : undefined }))
            }
            material = lit.get(name)!
          } else {
            const key = `${name}|${fade ? which : ''}`
            if (!vertexLit.has(key)) vertexLit.set(key, baked(spec, { fade }))
            material = vertexLit.get(key)!
          }
        }
        const mesh = new THREE.Mesh(src.geometry, material)
        mesh.name = `${id}:${kind}:${name}`
        mesh.matrix.copy(src.matrixWorld)
        mesh.matrixAutoUpdate = false
        if (kind === 'decal') mesh.renderOrder = 1
        if (roof) tops[which].push(mesh)
        root.add(mesh)
      })
    })
    root.updateMatrixWorld(true)
    return { root, floor, fades, tops }
  }, [gltfs, maps])

  useEffect(() => {
    bakeScale.value = EXPOSURE
  }, [])

  useFrame(({ camera }, dt) => {
    floor.uniforms.uT.value = missionT(mission.zone, mission.beat, mission.beatT)
    const k = driftAmount()
    floor.uniforms.uDrift.value.set(DRIFT_VECTOR[0] * k, DRIFT_VECTOR[2] * k)
    // each roof dissolves as the camera rises through its own height, so the loop-closure shot
    // still gets its view down into the facility
    const ease = 1 - Math.exp(-Math.min(0.05, dt || 0.016) * 6)
    for (const [key, h] of [['low', ROOM_HEIGHT], ['hall', HALL.height]] as const) {
      const want = 1 - THREE.MathUtils.clamp((camera.position.y - h + 0.75) / 1.1, 0, 1)
      const f = fades[key]
      f.value += (want - f.value) * ease
      const on = f.value > 0.02
      for (const o of tops[key]) o.visible = on
    }
  })

  return <primitive object={root} />
}

IDS.forEach((id) => useGLTF.preload(model(id), DRACO))

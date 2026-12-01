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
import { PANELS, baked, bakeScale, emitter, floorExtra } from './baked'
import { EMIT, SPEC } from './palette'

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

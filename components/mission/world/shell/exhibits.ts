'use client'

import { useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { asset } from '@/lib/base-path'
import meta from '@/lib/mission/world-meta.json'
import { baked, emitter } from './baked'
import { EMIT, SPEC } from './palette'

/**
 * The things whose number follows the content: a pedestal per project, a screen per role, a podium
 * per hackathon, and the AMR fleet. Each is modelled once in Blender and lit there, standing where
 * one of them typically goes, so it carries the same stored light as the building around it. This
 * hands out their geometry and materials; where they stand is the caller's business.
 */
const URL = asset(`/world/exhibits.glb?v=${meta.version}`)
const DRACO = asset('/draco/')

export type ExhibitName = 'pedestal' | 'placard' | 'placard_arm' | 'amr_body' | 'amr_deck' | 'amr_wheel' | 'amr_tote' | `podium_${number}`
export interface Part {
  geometry: THREE.BufferGeometry
  material: THREE.Material
}

const materials = new Map<string, THREE.Material>()
function materialFor(name: string) {
  let m = materials.get(name)
  if (!m) {
    m = EMIT[name] ? emitter(EMIT[name][0], EMIT[name][1]) : baked(SPEC[name] ?? SPEC.steel)
    materials.set(name, m)
  }
  return m
}

let cache: { scene: THREE.Object3D; byName: Map<string, Part[]> } | null = null
function index(scene: THREE.Object3D) {
  if (cache?.scene === scene) return cache.byName
  // every top-level node is one exhibit; a mesh with several materials arrives as several
  // primitives, so an exhibit is a list of parts
  const byName = new Map<string, Part[]>()
  scene.updateMatrixWorld(true)
  for (const node of scene.children) {
    const parts: Part[] = []
    node.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      parts.push({ geometry: mesh.geometry, material: materialFor((mesh.material as THREE.Material).name) })
    })
    byName.set(node.name, parts)
  }
  cache = { scene, byName }
  return byName
}

/** Geometry and material of every part of an exhibit, in the exhibit's own frame. */
export function useExhibit(name: ExhibitName): Part[] {
  const gltf = useGLTF(URL, DRACO)
  return useMemo(() => {
    const byName = index(gltf.scene)
    const parts = byName.get(name)
    if (!parts) console.warn(`exhibits: no "${name}" in exhibits.glb (have ${[...byName.keys()].join(', ')})`)
    return parts ?? []
  }, [gltf, name])
}

useGLTF.preload(URL, DRACO)

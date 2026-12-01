'use client'

import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { RACKS } from '@/lib/mission/facility'
import { credentialGroups } from '@/content/credentials'
import { mission } from '@/lib/mission/store'
import { makeLabelTexture } from '../labels'

/** The shelving and its archive boxes are modelled in the building (scripts/blender/world); what
 *  stays here is each rack's registry label, which lights when its group is the one on screen. */
function Rack({ index }: { index: number }) {
  const r = RACKS[index]
  const group = credentialGroups[Math.floor(index / 2)]
  const tex = useMemo(
    () => makeLabelTexture([{ text: `${group.id.toUpperCase()}_REGISTRY`, size: 24, color: '#ff7a1a' }, { text: group.title.toUpperCase(), size: 40, color: '#e9eef3', font: '700' }, { text: `${group.items.length} ITEMS`, size: 22, color: '#8a94a6' }], { w: 640, h: 224, bg: '#0d1117', pad: 28 }),
    [group],
  )
  const face = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), [tex])
  const label = useRef<THREE.MeshStandardMaterial>(null)
  useFrame((_, dt) => {
    const on = mission.zone === 5 && mission.beat === Math.floor(index / 2) ? 1 : 0.12
    if (label.current) label.current.emissiveIntensity += (on - label.current.emissiveIntensity) * Math.min(1, dt * 4)
  })
  // the bay is 2.5 m long along its local Z, so yaw only picks which way the open face looks:
  // the east row (side 1) faces -X into the corridor, the west row faces +X
  const yaw = r.side === 1 ? Math.PI : 0
  return (
    <group position={[r.x - r.side * 0.25, 0, r.z]} rotation={[0, yaw, 0]}>
      {/* label strip on the front edge of the top shelf */}
      <mesh position={[0.26, 2.05, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.6, 0.42]} />
        <meshStandardMaterial ref={label} map={tex} emissive="#ff7a1a" emissiveIntensity={0.12} roughness={0.5} />
      </mesh>
      <mesh position={[0.262, 2.05, 0]} rotation={[0, Math.PI / 2, 0]} material={face}>
        <planeGeometry args={[1.6, 0.42]} />
      </mesh>
    </group>
  )
}

export function Zone5Credentials() {
  return (
    <group>
      {RACKS.map((_, i) => (
        <Rack key={i} index={i} />
      ))}
    </group>
  )
}

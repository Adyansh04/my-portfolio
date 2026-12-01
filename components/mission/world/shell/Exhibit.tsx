'use client'

import type { ThreeElements } from '@react-three/fiber'
import { useExhibit, type ExhibitName } from './exhibits'

/** One exhibit, drawn. Takes any group props, so it is positioned like any other object. */
export function Exhibit({ name, ...props }: { name: ExhibitName } & ThreeElements['group']) {
  const parts = useExhibit(name)
  return (
    <group {...props}>
      {parts.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={p.material} />
      ))}
    </group>
  )
}

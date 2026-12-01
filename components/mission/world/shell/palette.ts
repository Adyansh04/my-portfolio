import type { BakedSpec } from './baked'

/**
 * One entry per material name in the GLBs. `albedo` is the colour the path tracer bounced light
 * off (MATS in scripts/blender/world/build.py): keep the two in step, or the stored bounce light
 * will be the wrong colour for the surface it lands on.
 */
export const SPEC: Record<string, BakedSpec> = {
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
  amr: { set: 'steel', scale: 0.5, albedo: [0.46, 0.49, 0.53], roughness: 0.75, metalness: 0.25, normalScale: 0.25, env: 1.0 },
}
/** [colour, brightness]. Over 1 so the bloom pass picks them up as light. */
export const EMIT: Record<string, [[number, number, number], number]> = {
  lens: [[0.8, 0.9, 1.0], 2.6],
  accent: [[1.0, 0.36, 0.06], 1.7],
}

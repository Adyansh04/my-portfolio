import * as THREE from 'three'
import { textures, type SetName } from '../materials'

/**
 * Materials for the baked building.
 *
 * The facility's light is path traced in Blender (scripts/blender/world) and stored: flat surfaces
 * carry it in a lightmap, everything else per vertex in a `_light` attribute. A material here is a
 * MeshStandardMaterial with its lighting replaced: no real-time light reaches it at all, the stored
 * light is its whole diffuse term, and the environment map supplies the reflections, dimmed where
 * the stored light is dim so a dark corner does not glint.
 *
 * That is cheaper than what it replaces (the light loops are gone from these shaders) and it is the
 * only way this page gets soft shadows and bounce light.
 */

/** Exposure of the stored light, shared by every baked material. */
export const bakeScale = { value: 1 }

export interface BakedSpec {
  /** PBR detail set; omit for a flat colour */
  set?: SetName
  /** metres per texture tile */
  scale?: number
  /** the colour the surface should average out to, linear RGB: the same number the bake bounced light off */
  albedo: [number, number, number]
  roughness?: number
  metalness?: number
  normalScale?: number
  /** strength of the set's cavity occlusion */
  ao?: number
  /** reflection strength */
  env?: number
  /** how much of the albedo map's own variation to keep: 0 is the flat colour, 1 the map as painted */
  contrast?: number
}

/** mean linear colour of each albedo map, so `albedo` can be an absolute colour rather than a tint */
const MEAN: Record<SetName, [number, number, number]> = {
  concrete: [0.198, 0.218, 0.245],
  panel: [0.147, 0.177, 0.213],
  deck: [0.101, 0.114, 0.139],
  steel: [0.39, 0.409, 0.44],
  crate: [0.383, 0.247, 0.126],
  rubber: [0.074, 0.079, 0.087],
}

export interface BakedExtra {
  /** distinguishes the compiled program from the plain one */
  key: string
  uniforms?: Record<string, THREE.IUniform>
  /** GLSL declarations for the fragment shader */
  pars?: string
  /** runs right after the stored light is read; may change `baked` and add to `totalEmissiveRadiance` */
  light?: string
  /** runs in place of the normal-map chunk's start, to bend `normal` */
  normal?: string
  /** runs after the albedo is read; may change `diffuseColor` */
  color?: string
  /** runs after roughness is read; may change `roughnessFactor` */
  roughness?: string
}

export interface BakedOptions {
  /** the room's lightmap; without one the light comes from the `_light` vertex attribute */
  lightMap?: THREE.Texture
  lightMapScale?: number
  /** shared uniform: 1 solid … 0 gone. Roof parts dissolve when the camera rises through them. */
  fade?: { value: number }
  extra?: BakedExtra
  /** decals sit a few millimetres over the floor */
  decal?: boolean
}

const LIGHT_BEGIN = /* glsl */ `
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_LIGHTMAP
  vec3 baked = texture2D( lightMap, vLightMapUv ).rgb * lightMapIntensity * uBake;
#else
  vec3 baked = vBaked * uBake;
#endif
/*BAKED_LIGHT*/
vec3 iblIrradiance = vec3( 0.0 );
// the stored value is what a white surface would radiate, so times PI to get back to irradiance
vec3 irradiance = baked * PI;
vec3 radiance = vec3( 0.0 );
vec3 clearcoatRadiance = vec3( 0.0 );
`

const LIGHT_MAPS = /* glsl */ `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  // a reflection needs light to reflect: where the bake found little, the environment is held back
  float bakedLum = dot( baked, vec3( 0.2126, 0.7152, 0.0722 ) );
  radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * uEnv * clamp( bakedLum * 3.2, 0.02, 1.0 );
#endif
`

const FADE = /* glsl */ `
#ifdef ROOF_FADE
  if ( uFade < 0.995 ) {
    // interleaved gradient noise: a stable dither, so the roof dissolves without sorting or blending
    float n = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
    if ( n >= uFade ) discard;
  }
#endif
`

export function baked(spec: BakedSpec, o: BakedOptions = {}) {
  const vertexLit = !o.lightMap
  const m = new THREE.MeshStandardMaterial({
    roughness: spec.roughness ?? (spec.set ? 1 : 0.8),
    metalness: spec.metalness ?? 0,
  })
  const [r, g, b] = spec.albedo
  if (spec.set) {
    const t = textures(spec.set)
    const mean = MEAN[spec.set]
    const repeat = 1 / (spec.scale ?? 2)
    const clone = (src: THREE.Texture) => {
      const c = src.clone()
      c.repeat.set(repeat, repeat)
      c.needsUpdate = true
      return c
    }
    m.map = clone(t.map)
    m.normalMap = clone(t.normalMap)
    const orm = clone(t.ormMap)
    m.roughnessMap = orm
    m.metalnessMap = orm
    m.aoMap = orm
    m.aoMapIntensity = spec.ao ?? 1
    m.normalScale.setScalar(spec.normalScale ?? 1)
    m.color.setRGB(r / mean[0], g / mean[1], b / mean[2])
  } else {
    m.color.setRGB(r, g, b)
  }
  if (o.lightMap) {
    m.lightMap = o.lightMap
    m.lightMapIntensity = o.lightMapScale ?? 1
  }
  if (o.decal) {
    m.polygonOffset = true
    m.polygonOffsetFactor = -2
    m.polygonOffsetUnits = -2
  }
  if (o.fade) m.defines = { ...m.defines, ROOF_FADE: '' }
  const x = o.extra
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBake = bakeScale
    shader.uniforms.uEnv = { value: spec.env ?? 1 }
    shader.uniforms.uFlat = { value: new THREE.Color().setRGB(r, g, b) }
    shader.uniforms.uContrast = { value: spec.contrast ?? 1 }
    if (o.fade) shader.uniforms.uFade = o.fade
    Object.assign(shader.uniforms, x?.uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexLit ? 'attribute vec3 _light;\nvarying vec3 vBaked;' : ''}\nvarying vec3 vWorldPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexLit ? 'vBaked = _light * _light; // stored as a square root' : ''}\nvWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`)
    let f = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uBake;\nuniform float uEnv;\nuniform float uFade;\nuniform vec3 uFlat;\nuniform float uContrast;\n${vertexLit ? 'varying vec3 vBaked;' : ''}\nvarying vec3 vWorldPos;\n${x?.pars ?? ''}`,
      )
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FADE}`)
      .replace('#include <lights_fragment_begin>', LIGHT_BEGIN.replace('/*BAKED_LIGHT*/', x?.light ?? ''))
      .replace('#include <lights_fragment_maps>', LIGHT_MAPS)
    f = f.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix( uFlat, diffuseColor.rgb, uContrast );\n${x?.color ?? ''}`)
    if (x?.roughness) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${x.roughness}`)
    if (x?.normal) f = f.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${x.normal}`)
    shader.fragmentShader = f
  }
  m.customProgramCacheKey = () => `baked-${vertexLit ? 'v' : 'l'}${o.fade ? 'f' : ''}-${x?.key ?? ''}`
  return m
}

/** Something that gives light rather than taking it: lamp lenses, the accent strips. */
export function emitter(color: [number, number, number], strength: number, fade?: { value: number }) {
  const m = new THREE.MeshBasicMaterial({ toneMapped: false })
  m.color.setRGB(color[0] * strength, color[1] * strength, color[2] * strength)
  if (fade) {
    m.defines = { ROOF_FADE: '' }
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uFade = fade
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uFade;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FADE}`)
    }
    m.customProgramCacheKey = () => 'emitter-fade'
  }
  return m
}

/* ------------------------------------------------------------------ surface-specific patches */

/**
 * Wall panels. The seams are a height field in world space, so the normal bends along them and each
 * panel is a slightly different sheet of metal. Done here rather than in geometry because the wall
 * has to stay one flat quad per face for the lightmap.
 */
export const PANELS: BakedExtra = {
  key: 'panels',
  pars: /* glsl */ `
    float hash21( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
    vec2 panelId( vec3 p ) { return vec2( floor( ( p.x + p.z ) / 1.2 ), floor( p.y / 0.65 ) ); }
    float groove( vec3 p ) {
      float u = abs( fract( ( p.x + p.z ) / 1.2 ) - 0.5 );
      float v = abs( fract( p.y / 0.65 ) - 0.5 );
      return ( 1.0 - smoothstep( 0.0, 0.012, u ) ) + ( 1.0 - smoothstep( 0.0, 0.02, v ) );
    }`,
  normal: /* glsl */ `
    {
      float h = groove( vWorldPos );
      vec3 dpx = dFdx( vWorldPos ), dpy = dFdy( vWorldPos );
      vec3 r1 = cross( dpy, normal ), r2 = cross( normal, dpx );
      float det = dot( dpx, r1 );
      vec3 grad = sign( det ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 );
      normal = normalize( abs( det ) * normal - grad * 0.05 );
    }`,
  roughness: /* glsl */ `roughnessFactor *= 0.8 + 0.4 * hash21( panelId( vWorldPos ) );`,
  color: /* glsl */ `
    float wear = hash21( panelId( vWorldPos ) + 3.7 );
    diffuseColor.rgb *= ( 0.9 + 0.2 * wear ) * ( 1.0 - 0.45 * min( 1.0, groove( vWorldPos ) ) );`,
}

/**
 * The floor is also the map. Cells the robot has not scanned yet are held nearly dark; when the
 * sweep reaches them they come up to their real light, and the occupancy grid flashes over them in
 * the accent and settles to a faint trace. The slab itself never moves; the grid is the robot's
 * belief about it, so the grid is what drifts until the loop closes.
 */
export function floorExtra(seen: THREE.Texture, origin: [number, number], span: [number, number], cell: number): BakedExtra & { uniforms: { uT: { value: number }; uDrift: { value: THREE.Vector2 } } } {
  const uniforms = {
    uSeen: { value: seen },
    uT: { value: 0 },
    uDrift: { value: new THREE.Vector2() },
    uOrigin: { value: new THREE.Vector2(...origin) },
    uSpan: { value: new THREE.Vector2(...span) },
    uCell: { value: cell },
    uAccent: { value: new THREE.Color('#ff7a1a') },
  }
  return {
    key: 'floor',
    uniforms,
    pars: /* glsl */ `
      uniform sampler2D uSeen;
      uniform float uT;
      uniform vec2 uDrift;
      uniform vec2 uOrigin;
      uniform vec2 uSpan;
      uniform float uCell;
      uniform vec3 uAccent;`,
    color: /* glsl */ `
      {
        // saw-cut control joints every four metres
        vec2 j = abs( fract( vWorldPos.xz / 4.0 + 0.5 ) - 0.5 ) * 4.0;
        float cut = 1.0 - smoothstep( 0.004, 0.011, min( j.x, j.y ) );
        diffuseColor.rgb *= 1.0 - 0.5 * cut;
      }`,
    light: /* glsl */ `
      {
        vec2 mapPos = vWorldPos.xz - uDrift;
        float seen = texture2D( uSeen, ( mapPos - uOrigin ) / uSpan ).r;
        float age = uT - seen;
        float known = smoothstep( -0.003, 0.0, age );
        float fresh = ( 1.0 - smoothstep( 0.0, 0.03, age ) ) * step( 0.004, seen ) * known;
        vec2 c = abs( fract( mapPos / uCell ) - 0.5 );
        float w = fwidth( mapPos.x / uCell ) * 1.5;
        float line = smoothstep( 0.5 - 0.035 - w, 0.5 - 0.02, max( c.x, c.y ) );
        baked *= mix( 0.055, 1.0, known );
        totalEmissiveRadiance += uAccent * ( fresh * 0.07 + line * ( fresh * 0.34 + known * 0.01 ) );
      }`,
  }
}

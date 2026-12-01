/**
 * Writes the facility plan the site is built from to JSON, for the Blender world builder.
 *
 *   node --import ./scripts/register-ts.mjs scripts/blender/world/export-world.mjs [out.json]
 *
 * The site and the bake must agree on every wall, door, rack and lamp, so Blender never has its
 * own copy of the layout: it reads this file, and this file is the TypeScript modules verbatim.
 */
import { writeFileSync } from 'node:fs'
import * as F from '../../../lib/mission/facility.ts'
import * as T from '../../../lib/mission/traffic.ts'
import { PROPS } from '../../../lib/mission/props.ts'
import { ZONES } from '../../../lib/mission/zones.ts'
import { routePose } from '../../../lib/mission/path.ts'
import { shotAt } from '../../../lib/mission/camera.ts'

const out = process.argv[2] ?? 'scripts/blender/world/world.json'
/** The site's own camera at a few moments of the mission, so a preview render is the shot a visitor gets. */
const shot = (name, zone, zt) => {
  const beats = ZONES[zone].beats
  const beat = Math.min(beats - 1, Math.floor(zt * beats))
  const p = routePose(zone, beat, Math.min(1, zt * beats - beat))
  const s = shotAt(zone, zt, { x: p.x, y: 0, z: p.z, yaw: 0, speed: 0 }, beat)
  return { name, pos: s.pos, look: s.look, robot: [p.x, p.z] }
}
const hallBeat = (b, hold = 0.8) => (b + hold) / ZONES[3].beats
const shots = [
  shot('spawn', 0, 0.05),
  shot('spawn-wide', 0, 0.95),
  shot('profile', 1, 0.5),
  shot('profile-exit', 1, 0.95),
  shot('corridor', 2, 0.4),
  shot('hall-entry', 3, hallBeat(0, 0.2)),
  shot('hall-north', 3, hallBeat(2)),
  shot('hall-south', 3, hallBeat(ZONES[3].beats - 3)),
  shot('alcove', 4, 0.6),
  shot('archive', 5, 0.5),
  shot('dock-rise', 6, 0.35),
  shot('dock', 6, 1),
]

const world = {
  wallThickness: F.WALL_THICKNESS,
  wallBand: F.WALL_HEIGHT,
  doorWidth: F.DOOR_WIDTH,
  doorHeight: F.DOOR_HEIGHT,
  hall: F.HALL,
  bounds: F.BOUNDS,
  rooms: F.ROOMS.map((r) => ({ ...r, height: F.roomHeight(r.zone) })),
  walls: F.WALLS,
  displayWall: F.DISPLAY_WALL,
  spawnPad: F.SPAWN_PAD,
  dockPad: F.DOCK_PAD,
  archiveRacks: F.RACKS,
  podiums: F.PODIUMS,
  props: PROPS,
  hallRacks: T.HALL_RACKS,
  rackBay: T.RACK_BAY,
  stations: T.STATIONS,
  lanes: T.AMR_ROUTES.map((r) => T.buildTimeline(r).lane),
  pads: T.PADS,
  padRadius: T.PAD_RADIUS,
  trussX: T.TRUSS_X,
  shots,
}
writeFileSync(out, JSON.stringify(world, null, 1))
console.log(`wrote ${out}: ${world.rooms.length} rooms, ${world.walls.length} walls, ${world.props.length} props, ${world.hallRacks.length} rack bays`)

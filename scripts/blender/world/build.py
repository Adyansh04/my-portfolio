"""
Builds the facility in Blender from the site's own plan, bakes its lighting, and exports it.

    node --import ./scripts/register-ts.mjs scripts/blender/world/export-world.mjs
    blender --background --factory-startup --python scripts/blender/world/build.py -- preview /tmp/world
    blender --background --factory-startup --python scripts/blender/world/build.py -- bake /tmp/world

The site used to light this building in real time with a hemisphere light and a few point lights,
and no shadows: every surface got the same light from every side, which is why it read as blocks.
Here the light is path traced once (Cycles, on the GPU) and stored: big flat surfaces carry it in a
lightmap per room, everything else carries it per vertex. At runtime nothing in the building is lit
at all, which is both the cheapest and the most realistic lighting the page can have.

`preview` renders the camera shots listed in world.json so the lighting can be judged without a
bake; `bake` writes one GLB and one lightmap (.npy, packed to an image by pack.py) per room.
"""
import bpy
import json
import math
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np  # noqa: E402
import geo  # noqa: E402
from geo import Part, box, beam, rod, disc, rect, xf, newell, dot  # noqa: E402
import kit  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:]
MODE = ARGS[0] if ARGS else 'preview'
OUT = ARGS[1] if len(ARGS) > 1 else '/tmp/world'
ONLY = set(ARGS[2].split(',')) if len(ARGS) > 2 else None   # preview: shot names; bake: room ids
os.makedirs(OUT, exist_ok=True)
W = json.load(open(os.path.join(HERE, 'world.json')))

T = W['wallThickness']
DW, DH = W['doorWidth'], W['doorHeight']
BAND = W['wallBand']
ROOMS = W['rooms']
HALL = W['hall']
BY_ID = {r['id']: r for r in ROOMS}

# ------------------------------------------------------------------------------ materials
# Diffuse colour is what the path tracer bounces off; the site swaps every one of these for its own
# PBR material by name, so only the hue and value matter here. Emitters are (colour, strength).
MATS = {
    # lightmapped
    'floor': (0.17, 0.18, 0.195), 'wall': (0.20, 0.225, 0.265), 'wall_hi': (0.075, 0.085, 0.105), 'deck': (0.06, 0.07, 0.085),
    'paint_orange': (0.85, 0.30, 0.04), 'paint_white': (0.62, 0.64, 0.66), 'paint_dark': (0.05, 0.06, 0.075),
    'paint_cyan': (0.10, 0.48, 0.62), 'pad': (0.045, 0.05, 0.06),
    # vertex lit
    'steel': (0.36, 0.385, 0.42), 'dark': (0.055, 0.062, 0.075), 'struct': (0.105, 0.125, 0.16), 'galv': (0.44, 0.46, 0.48),
    'safety': (0.78, 0.50, 0.06), 'safety2': (0.80, 0.27, 0.035), 'red': (0.47, 0.055, 0.05), 'rubber': (0.03, 0.03, 0.034),
    'rack': (0.06, 0.115, 0.235), 'crate_a': (0.12, 0.185, 0.29), 'crate_b': (0.27, 0.29, 0.31), 'crate_c': (0.62, 0.27, 0.05),
    'carton': (0.42, 0.30, 0.17), 'wrap': (0.50, 0.55, 0.60), 'wood': (0.37, 0.27, 0.16), 'white': (0.80, 0.80, 0.78),
    'archive': (0.085, 0.10, 0.13), 'archive2': (0.16, 0.19, 0.24), 'exterior': (0.10, 0.115, 0.14), 'roof': (0.16, 0.17, 0.19),
    'amr': (0.46, 0.49, 0.53),
}
EMIT = {
    'lens': ((0.80, 0.90, 1.00), 9.0),
    'accent': ((1.00, 0.33, 0.045), 34.0),
    'screen': ((0.30, 0.52, 1.00), 2.4),
}
LAMP_COLOR = (0.74, 0.86, 1.0)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
materials = {}


def make_material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.85
    bsdf.inputs['Specular IOR Level'].default_value = 0.0
    if name in EMIT:
        col, strength = EMIT[name]
        bsdf.inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1)
        bsdf.inputs['Emission Color'].default_value = (*col, 1)
        bsdf.inputs['Emission Strength'].default_value = strength
    else:
        bsdf.inputs['Base Color'].default_value = (*MATS[name], 1)
    return m


for _name in list(MATS) + list(EMIT):
    materials[_name] = make_material(_name)


# ------------------------------------------------------------------------------ plan helpers

def room_at(x, z):
    for r in ROOMS:
        if r['x0'] <= x < r['x1'] and r['z0'] <= z < r['z1']:
            return r
    return None


class Face:
    """One side of a wall as seen from one room: a rectangle with door openings cut out of it."""
    def __init__(self, room, horizontal, fixed, side, s0, s1, doors):
        self.room, self.horizontal, self.fixed, self.side = room, horizontal, fixed, side
        self.s0, self.s1, self.doors = s0, s1, doors
        self.h = room['height']
        self.plane = fixed + side * T / 2

    def at(self, s, y, proud=0.0):
        p = self.plane + self.side * proud
        return (s, y, p) if self.horizontal else (p, y, s)

    @property
    def normal(self):
        return (0, 0, self.side) if self.horizontal else (self.side, 0, 0)

    def solid(self, pad=0.0):
        """Stretches of the face between its doors, optionally held back from the door edges."""
        out, cur = [], self.s0
        for d in sorted(self.doors):
            if d - DW / 2 - pad > cur:
                out.append((cur, d - DW / 2 - pad))
            cur = d + DW / 2 + pad
        if self.s1 > cur:
            out.append((cur, self.s1))
        return out


FACES = []          # interior wall faces
EXTERIOR = []       # (horizontal, fixed, side, s0, s1, y0, y1) faces nobody stands in front of
TOPS = []           # (horizontal, fixed, s0, s1, y) wall caps
for w in W['walls']:
    horizontal = w['a'][1] == w['b'][1]
    ax = 0 if horizontal else 1
    lo, hi = sorted((w['a'][ax], w['b'][ax]))
    fixed = w['a'][1] if horizontal else w['a'][0]
    doors = w.get('doors', [])
    cuts = {lo, hi}
    for r in ROOMS:
        for v in ((r['x0'], r['x1']) if horizontal else (r['z0'], r['z1'])):
            if lo < v < hi:
                cuts.add(v)
    cuts = sorted(cuts)
    for s0, s1 in zip(cuts, cuts[1:]):
        mid = (s0 + s1) / 2
        rs = {}
        for side in (-1, 1):
            p = (mid, fixed + side * 0.4) if horizontal else (fixed + side * 0.4, mid)
            rs[side] = room_at(*p)
        top = max(r['height'] for r in rs.values() if r)
        TOPS.append((horizontal, fixed, s0 - T / 2, s1 + T / 2, top))
        for side in (-1, 1):
            r = rs[side]
            if r is None:
                EXTERIOR.append((horizontal, fixed, side, s0 - T / 2, s1 + T / 2, 0.0, top))
                continue
            rlo, rhi = (r['x0'], r['x1']) if horizontal else (r['z0'], r['z1'])
            f0, f1 = max(s0, rlo + T / 2), min(s1, rhi - T / 2)
            FACES.append(Face(r, horizontal, fixed, side, f0, f1, [d for d in doors if f0 < d < f1]))
            if r['height'] < top - 1e-6:
                EXTERIOR.append((horizontal, fixed, side, s0 - T / 2, s1 + T / 2, r['height'], top))

# one face per (room, wall line, side): a wall crossing a room boundary was split above, join it back
_merged = {}
for f in FACES:
    k = (f.room['id'], f.horizontal, f.fixed, f.side)
    if k in _merged:
        g = _merged[k]
        g.s0, g.s1, g.doors = min(g.s0, f.s0), max(g.s1, f.s1), sorted(set(g.doors + f.doors))
    else:
        _merged[k] = f
FACES = list(_merged.values())

# ------------------------------------------------------------------------------ lightmap atlases
DENSITY = 40.0            # texels per metre on floors
WALL_K, DECK_K = 0.75, 0.34
GUTTER = 6
SIZES = (512, 768, 1024, 1536, 2048)


def shelf_pack(rects, size):
    """rects: [(key, w, h)] in pixels. Returns {key: (x, y, w, h)} or None if they do not fit."""
    out, x, y, row = {}, GUTTER, GUTTER, 0
    for key, w, h in sorted(rects, key=lambda r: -r[2]):
        if w + 2 * GUTTER > size:
            return None
        if x + w + GUTTER > size:
            x, y, row = GUTTER, y + row + GUTTER, 0
        if y + h + GUTTER > size:
            return None
        out[key] = (x, y, w, h)
        x += w + GUTTER
        row = max(row, h)
    return out


ATLAS = {}
for r in ROOMS:
    wdt, dep = r['x1'] - r['x0'], r['z1'] - r['z0']
    faces = [f for f in FACES if f.room is r]

    def rects(d):
        out = [('floor', math.ceil(wdt * d), math.ceil(dep * d)), ('deck', math.ceil(wdt * d * DECK_K), math.ceil(dep * d * DECK_K))]
        out += [(('wall', i), math.ceil((f.s1 - f.s0) * d * WALL_K), math.ceil(f.h * d * WALL_K)) for i, f in enumerate(faces)]
        return out

    chosen = None
    for size in SIZES:
        d = DENSITY
        while d >= 34 and chosen is None:
            p = shelf_pack(rects(d), size)
            if p:
                chosen = (size, d, p)
            d -= 1
        if chosen:
            break
    if chosen is None:
        d = DENSITY
        while chosen is None:
            d -= 0.5
            p = shelf_pack(rects(d), SIZES[-1])
            if p:
                chosen = (SIZES[-1], d, p)
    size, d, packed = chosen
    ATLAS[r['id']] = {'size': size, 'density': d, 'rects': packed, 'faces': faces}
    print(f"atlas {r['id']:<12} {size}px  {d:.1f} px/m  {len(faces)} wall faces")


def uv_rect(room_id, key):
    a = ATLAS[room_id]
    x, y, w, h = a['rects'][key]
    s = a['size']
    # half a texel in from each edge, so bilinear filtering never reaches into the gutter
    return ((x + 0.5) / s, (y + 0.5) / s, (x + w - 0.5) / s, (y + h - 0.5) / s)


def floor_lm(room):
    u0, v0, u1, v1 = uv_rect(room['id'], 'floor')
    return lambda x, z: (u0 + (x - room['x0']) / (room['x1'] - room['x0']) * (u1 - u0), v0 + (z - room['z0']) / (room['z1'] - room['z0']) * (v1 - v0))


# ------------------------------------------------------------------------------ parts
LM = {r['id']: Part(f"{r['id']}_lm") for r in ROOMS}          # floor, walls
DECAL = {r['id']: Part(f"{r['id']}_decal") for r in ROOMS}    # floor paint: reads the floor's lightmap, takes no part in the bake
LMTOP = {r['id']: Part(f"{r['id']}_lmtop") for r in ROOMS}    # roof deck
DET = {r['id']: Part(f"{r['id']}_detail") for r in ROOMS}     # everything standing in the room
DTOP = {r['id']: Part(f"{r['id']}_top") for r in ROOMS}       # everything hung from the roof
EXT = Part('exterior')                                         # wall caps and outside faces
BAKEONLY = Part('bakeonly')                                    # emitters that only exist to light the bake
LAMPS = []                                                     # (x, y, z, watts, along_x, length)


def facing(part, pts, normal, mat, lm=None):
    if dot(newell(pts), normal) < 0:
        pts = list(reversed(pts))
        lm = list(reversed(lm)) if lm else None
    part.poly(pts, mat, lm=lm)


# ---- floors, decks, walls (lightmapped)
for r in ROOMS:
    rid = r['id']
    fl = floor_lm(r)
    pts = [(r['x0'], 0, r['z1']), (r['x1'], 0, r['z1']), (r['x1'], 0, r['z0']), (r['x0'], 0, r['z0'])]
    facing(LM[rid], pts, (0, 1, 0), 'floor', [fl(p[0], p[2]) for p in pts])
    u0, v0, u1, v1 = uv_rect(rid, 'deck')
    pts = [(r['x0'], r['height'], r['z0']), (r['x1'], r['height'], r['z0']), (r['x1'], r['height'], r['z1']), (r['x0'], r['height'], r['z1'])]
    facing(LMTOP[rid], pts, (0, -1, 0), 'deck', [(u0 + (p[0] - r['x0']) / (r['x1'] - r['x0']) * (u1 - u0), v0 + (p[2] - r['z0']) / (r['z1'] - r['z0']) * (v1 - v0)) for p in pts])

    for i, f in enumerate(ATLAS[rid]['faces']):
        u0, v0, u1, v1 = uv_rect(rid, ('wall', i))

        def lm_of(s, y, f=f, u0=u0, v0=v0, u1=u1, v1=v1):
            return (u0 + (s - f.s0) / (f.s1 - f.s0) * (u1 - u0), v0 + y / f.h * (v1 - v0))

        def panel(sa, sb, ya, yb, f=f, lm_of=lm_of, rid=rid):
            # split at the top of the panelled band, so the cladding above it can be another material
            for y0, y1, mat in ((ya, min(yb, BAND), 'wall'), (max(ya, BAND), yb, 'wall_hi')):
                if y1 - y0 < 1e-6:
                    continue
                c = [(sa, y0), (sb, y0), (sb, y1), (sa, y1)]
                facing(LM[rid], [f.at(s, y) for s, y in c], f.normal, mat, [lm_of(s, y) for s, y in c])

        for sa, sb in f.solid():
            panel(sa, sb, 0.0, f.h)
        for d in f.doors:
            panel(d - DW / 2, d + DW / 2, DH, f.h)

# ---- outside faces and wall caps (vertex lit, dark: nobody is meant to look at them for long)
for horizontal, fixed, side, s0, s1, y0, y1 in EXTERIOR:
    p = fixed + side * T / 2
    n = max(1, int((s1 - s0) / 2.5))
    for i in range(n):
        a, b = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n
        c = [(a, y0), (b, y0), (b, y1), (a, y1)]
        facing(EXT, [((s, y, p) if horizontal else (p, y, s)) for s, y in c], (0, 0, side) if horizontal else (side, 0, 0), 'exterior')
for horizontal, fixed, s0, s1, y in TOPS:
    n = max(1, int((s1 - s0) / 2.5))
    for i in range(n):
        a, b = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n
        c = [(a, -T / 2), (b, -T / 2), (b, T / 2), (a, T / 2)]
        facing(EXT, [((s, y, fixed + o) if horizontal else (fixed + o, y, s)) for s, o in c], (0, 1, 0), 'exterior')


# The building wraps a core that no room reaches (plant, risers). From inside nobody sees it; from
# the loop-closure shot above the roofs it was a hole straight through the floor plan. It gets a flat
# roof with a parapet and a few rooftop units, which is what would be there.
CORE = (-2 + T / 2, 16 - T / 2, 8 + T / 2, 30 - T / 2)   # x0, x1, z0, z1
cy = BY_ID['hero']['height'] - 0.05
nx, nz = 6, 8
for i in range(nx):
    for j in range(nz):
        xa, xb = CORE[0] + (CORE[1] - CORE[0]) * i / nx, CORE[0] + (CORE[1] - CORE[0]) * (i + 1) / nx
        za, zb = CORE[2] + (CORE[3] - CORE[2]) * j / nz, CORE[2] + (CORE[3] - CORE[2]) * (j + 1) / nz
        facing(EXT, [(xa, cy, za), (xb, cy, za), (xb, cy, zb), (xa, cy, zb)], (0, 1, 0), 'roof')
for k, (ux, uz) in enumerate(((3.0, 13.0), (9.5, 12.0), (5.5, 22.0), (12.0, 24.5))):
    box(EXT, 'galv', 1.8, 0.9, 1.2, c=(ux, cy + 0.55, uz), bevel=0.03)
    box(EXT, 'dark', 1.5, 0.06, 0.9, c=(ux, cy + 1.02, uz), bevel=0.01)
    for sx in (-1, 1):
        box(EXT, 'struct', 0.08, 0.1, 1.2, c=(ux + sx * 0.7, cy + 0.05, uz))
beam(EXT, 'galv', (2.0, cy + 0.3, 13.0), (2.0, cy + 0.3, 26.0), geo.circle(0.2, 10), step=1.5, smooth=True)

# ------------------------------------------------------------------------------ dressing the walls
def keepouts(face):
    """Stretches of a wall face that something else already occupies, so columns stay clear of them."""
    out = [(d - DW / 2 - 0.5, d + DW / 2 + 0.5) for d in face.doors]
    rid = face.room['id']
    if rid == 'profile' and face.horizontal and face.fixed == 0:
        out.append((W['displayWall']['x0'] - 0.6, W['displayWall']['x1'] + 0.6))
    for p in W['props']:
        if p['kind'] in ('cabinet', 'extinguisher', 'dock') and room_at(p['x'], p['z']) is face.room:
            s, o = (p['x'], p['z']) if face.horizontal else (p['z'], p['x'])
            if abs(o - face.plane) < 0.9:
                out.append((s - 0.75, s + 0.75))
    for k in W['archiveRacks']:
        if rid == 'credentials' and not face.horizontal and abs(k['x'] - face.plane) < 0.6:
            out.append((k['z'] - 1.6, k['z'] + 1.6))
    return out


for f in FACES:
    r, rid = f.room, f.room['id']
    P = DET[rid]
    # skirting, held back from the door jambs
    for sa, sb in f.solid(pad=0.07):
        beam(P, 'dark', f.at(sa, 0.07, 0.012), f.at(sb, 0.07, 0.012), rect(0.024, 0.14, 0.006), step=1.2)
    # cap rail round the top of the panelled band, with the accent strip tucked under its lip
    beam(P, 'steel', f.at(f.s0, BAND - 0.01, 0.024), f.at(f.s1, BAND - 0.01, 0.024), rect(0.048, 0.07, 0.008), step=1.2)
    beam(P, 'accent', f.at(f.s0, BAND - 0.062, 0.012), f.at(f.s1, BAND - 0.062, 0.012), rect(0.02, 0.022), step=1.2, caps=False)
    # columns: not in the two corridors (their walls are spoken for) and not behind the hall racking
    length = f.s1 - f.s0
    if rid in ('experience', 'credentials') or (rid == 'projects' and f.horizontal):
        continue
    n = max(0, round(length / 4.0) - 1)
    ko = keepouts(f)
    for i in range(n):
        s = f.s0 + length * (i + 1) / (n + 1)
        if any(a < s < b for a, b in ko):
            continue
        x, y, z = f.at(s, 0, 0.115)
        kit.column(P, x, z, f.h - 0.02, 0.0 if f.horizontal else math.pi / 2)

# the hall's long walls: slim columns where the trusses land, behind the racking
for x in W['trussX']:
    for z, s in ((HALL['z0'] + T / 2 + 0.07, 0), (HALL['z1'] - T / 2 - 0.07, 0)):
        kit.column(DET['projects'], x, z, HALL['height'] - 0.9, 0.0, size=0.14)

# doorways belong to the room the mission reaches them from
ORDER = [r['id'] for r in ROOMS]
for w in W['walls']:
    horizontal = w['a'][1] == w['b'][1]
    for d in w.get('doors', []):
        x, z = (d, w['a'][1]) if horizontal else (w['a'][0], d)
        sides = [room_at(x, z - 0.5), room_at(x, z + 0.5)] if horizontal else [room_at(x - 0.5, z), room_at(x + 0.5, z)]
        owner = min((r for r in sides if r), key=lambda r: ORDER.index(r['id']))
        if {s['id'] for s in sides if s} == {'hero', 'contact'}:
            owner = BY_ID['contact']
        kit.doorway(DET[owner['id']], x, z, horizontal, DW, DH, T)

# ------------------------------------------------------------------------------ roofs and light
for r in ROOMS:
    rid, h = r['id'], r['height']
    if rid == 'projects':
        continue
    P = DTOP[rid]
    kit.joists(P, r, h)
    wdt, dep = r['x1'] - r['x0'], r['z1'] - r['z0']
    along_x = wdt >= dep
    long, short = (wdt, dep) if along_x else (dep, wdt)
    # luminaires down the centre line
    m = max(1, int(long / 3.4))
    for i in range(m):
        t = (i + 0.5) / m * long
        x, z = (r['x0'] + t, (r['z0'] + r['z1']) / 2) if along_x else ((r['x0'] + r['x1']) / 2, r['z0'] + t)
        y = h - 0.36
        kit.luminaire(P, xf(x, y, z, math.pi / 2 if along_x else 0.0), drop=0.3)
        LAMPS.append((x, y - 0.11, z, 84.0 if short > 5 else 58.0, along_x, 1.3))
    # a duct down one side and a sprinkler main down the other
    o = short * 0.27
    y = h - 0.5
    if along_x:
        a, b = (r['x0'] + 0.5, y, r['z0'] + o), (r['x1'] - 0.5, y, r['z0'] + o)
        sa, sb = (r['x0'] + 0.3, h - 0.3, r['z1'] - o * 0.8), (r['x1'] - 0.3, h - 0.3, r['z1'] - o * 0.8)
    else:
        a, b = (r['x0'] + o, y, r['z0'] + 0.5), (r['x0'] + o, y, r['z1'] - 0.5)
        sa, sb = (r['x1'] - o * 0.8, h - 0.3, r['z0'] + 0.3), (r['x1'] - o * 0.8, h - 0.3, r['z1'] - 0.3)
    kit.duct(P, a, b, 0.17 if short > 5 else 0.13, hang_to=h - 0.02)
    rod(P, 'red', sa, sb, 0.022, 8, step=1.2, caps=True)
    n = max(2, int(long / 3.0))
    for i in range(n):
        t = (i + 0.5) / n
        c = (sa[0] + (sb[0] - sa[0]) * t, sa[1], sa[2] + (sb[2] - sa[2]) * t)
        rod(P, 'steel', c, (c[0], c[1] - 0.09, c[2]), 0.008, 5)
        kit.cyl(P, 'steel', 0.022, 0.012, c=(c[0], c[1] - 0.095, c[2]), seg=8)

# the hall: trusses, purlins, a duct under the chords down the aisle
P = DTOP['projects']
H = HALL['height']
for x in W['trussX']:
    kit.truss(P, x, HALL['z0'] + T / 2, HALL['z1'] - T / 2, H - 0.82, H - 0.2)
for k in range(7):
    z = HALL['z0'] + 0.8 + k * (HALL['z1'] - HALL['z0'] - 1.6) / 6
    beam(P, 'struct', (HALL['x0'] + 0.13, H - 0.1, z), (HALL['x1'] - 0.13, H - 0.1, z), geo.channel(0.07, 0.14, 0.008), step=2.0)
kit.duct(P, (HALL['x0'] + 1.2, H - 1.22, HALL['aisleZ']), (HALL['x1'] - 1.2, H - 1.22, HALL['aisleZ']), 0.27, hang_to=H - 0.82)
for x in [t + 4.0 for t in W['trussX'][:-1]]:   # supply diffusers between the trusses
    box(P, 'galv', 0.5, 0.16, 0.5, c=(x, H - 1.57, HALL['aisleZ']), bevel=0.02)
    box(P, 'dark', 0.4, 0.012, 0.4, c=(x, H - 1.655, HALL['aisleZ']))

# ------------------------------------------------------------------------------ the prop kit, placed
for p in W['props']:
    r = room_at(p['x'], p['z'])
    if r is None:
        continue
    rid = r['id']
    yaw = p.get('yaw', 0.0)
    y = p.get('y', 0.0)
    if p['kind'] == 'highbay':
        if rid != 'projects':
            continue    # rooms get their luminaires from the centre-line rule above
        kit.luminaire(DTOP[rid], xf(p['x'], y, p['z'], yaw), drop=H - 0.17 - y, length=1.5)
        LAMPS.append((p['x'], y - 0.11, p['z'], 215.0, False, 1.5))
    elif p['kind'] == 'cabletray':
        kit.cabletray(DTOP[rid], xf(p['x'], y, p['z'], yaw))
    else:
        kit.KIT[p['kind']](DET[rid], xf(p['x'], y, p['z'], yaw))

# ------------------------------------------------------------------------------ racking and stock
P = DET['projects']
RH = 4.3
LEVELS = (0.16, 1.27, 2.38, 3.49)
bay = W['rackBay']
pitch = 2.5
frames = set()
for i, b in enumerate(W['hallRacks']):
    for s in (-1, 1):
        fx = round(b['x'] + s * pitch / 2, 3)
        if (fx, b['z']) not in frames:
            frames.add((fx, b['z']))
            kit.rack_frame(P, fx, b['z'], b['yaw'], bay['d'], RH)
    kit.rack_bay(P, b['x'], b['z'], b['yaw'], pitch - 0.08, bay['d'], LEVELS, seed=i * 13 + 5)

for i, s in enumerate(W['stations']):
    r = room_at(*s['p'])
    at = xf(s['p'][0], 0, s['p'][1], (kit.h01(i, 3) - 0.5) * 0.08)
    kit.pallet(DET[r['id']], at, full=True)
    kit.load(DET[r['id']], at, kit.pick(('totes', 'totes', 'cartons'), i, 1), i * 17 + 3)

for k in W['archiveRacks']:
    # open face into the corridor: the east row (side 1) looks -X
    kit.archive_rack(DET['credentials'], k['x'] - k['side'] * 0.25, k['z'], math.pi if k['side'] == 1 else 0.0)

# the hall's east wall: two loading doors and a personnel door frame between them
for z in (HALL['z0'] + 4.6, HALL['z1'] - 4.6):
    kit.loading_door(DET['projects'], HALL['x1'] - T / 2 - 0.03, z, -math.pi / 2)

# ------------------------------------------------------------------------------ room specifics
# profile: the display wall's housing, and the glow of the screen itself for the bake
dw = W['displayWall']
P = DET['profile']
zf = dw['z'] + T / 2 - 0.02
cx, cy, ww, hh = (dw['x0'] + dw['x1']) / 2, (dw['y0'] + dw['y1']) / 2, dw['x1'] - dw['x0'], dw['y1'] - dw['y0']
wall_z = T / 2
box(P, 'dark', ww + 0.3, hh + 0.3, zf - wall_z, c=(cx, cy, (zf + wall_z) / 2), bevel=0.014)      # housing, back to the wall
for (bw, bh, bx, by) in ((ww + 0.24, 0.12, cx, dw['y1'] + 0.06), (ww + 0.24, 0.12, cx, dw['y0'] - 0.06), (0.12, hh, dw['x0'] - 0.06, cy), (0.12, hh, dw['x1'] + 0.06, cy)):
    box(P, 'dark', bw, bh, 0.1, c=(bx, by, zf + 0.03), bevel=0.012)
box(P, 'struct', ww + 0.7, 0.05, 0.16, c=(cx, dw['y0'] - 0.3, zf + 0.06), bevel=0.01)
for s in (-1, 1):
    box(P, 'struct', 0.07, dw['y0'] - 0.3, 0.12, c=(cx + s * (ww / 2 - 0.4), (dw['y0'] - 0.3) / 2, zf + 0.06), bevel=0.008)
facing(BAKEONLY, [(dw['x0'], dw['y0'], zf + 0.07), (dw['x1'], dw['y0'], zf + 0.07), (dw['x1'], dw['y1'], zf + 0.07), (dw['x0'], dw['y1'], zf + 0.07)], (0, 0, 1), 'screen')

# dock: the charging post against the west wall
dp = W['dockPad']
kit.chargepost(DET['contact'], xf(dp[0] - 3.6, 0, dp[1], 0.0))

# ------------------------------------------------------------------------------ floor paint
LANE_W, DASH = 1.12, 1.5
seen = set()
for lane in W['lanes']:
    for i in range(len(lane)):
        a, b = lane[i], lane[(i + 1) % len(lane)]
        key = tuple(sorted((tuple(round(v, 2) for v in a), tuple(round(v, 2) for v in b))))
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if key in seen or L < 0.05:
            continue
        seen.add(key)
        ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        nx, nz = -uz, ux

        def strip(t0, t1, off, width, mat='paint_orange'):
            # cut where it leaves a room: each piece is lit by the floor of the room it lies in
            n = max(1, int((t1 - t0) / 1.0))
            for j in range(n):
                ta, tb = t0 + (t1 - t0) * j / n, t0 + (t1 - t0) * (j + 1) / n
                mx, mz = a[0] + ux * (ta + tb) / 2 + nx * off, a[1] + uz * (ta + tb) / 2 + nz * off
                r = room_at(mx, mz)
                if r is None:
                    continue
                fl = floor_lm(r)
                pts = [(a[0] + ux * t + nx * (off + s * width / 2), 0.004, a[1] + uz * t + nz * (off + s * width / 2)) for t, s in ((ta, -1), (tb, -1), (tb, 1), (ta, 1))]
                facing(DECAL[r['id']], pts, (0, 1, 0), mat, [fl(p[0], p[2]) for p in pts])

        strip(0, L, LANE_W / 2, 0.06)
        strip(0, L, -LANE_W / 2, 0.06)
        d = 0.25
        while d + 0.55 < L:
            strip(d, d + 0.55, 0, 0.09)
            d += DASH

for px, pz in W['pads']:
    r = room_at(px, pz)
    fl = floor_lm(r)
    disc(DECAL[r['id']], 'pad', W['padRadius'], 0.004, xf(px, 0, pz), lm=fl)
    disc(DECAL[r['id']], 'paint_cyan', 0.68, 0.006, xf(px, 0, pz), r_in=0.6, lm=fl)
    disc(DECAL[r['id']], 'paint_cyan', 0.24, 0.006, xf(px, 0, pz), r_in=0.2, lm=fl)
for (px, pz), rid in ((W['spawnPad'], 'hero'), (W['dockPad'], 'contact')):
    fl = floor_lm(BY_ID[rid])
    disc(DECAL[rid], 'pad', 0.9, 0.004, xf(px, 0, pz), lm=fl)
    disc(DECAL[rid], 'paint_white' if rid == 'hero' else 'paint_dark', 1.0, 0.006, xf(px, 0, pz), r_in=0.9, lm=fl)

# ------------------------------------------------------------------------------ into Blender
col = scene.collection
OBJ = {}
for group, lightmapped in ((LM, True), (LMTOP, True), (DECAL, True), (DET, False), (DTOP, False)):
    for rid, part in group.items():
        if part.f:
            OBJ[part.name] = geo.build_object(part, materials, col, lightmapped)
OBJ['exterior'] = geo.build_object(EXT, materials, col)
OBJ['bakeonly'] = geo.build_object(BAKEONLY, materials, col)
total = sum(p.tris for g in (LM, LMTOP, DET, DTOP) for p in g.values()) + EXT.tris
print(f'geometry: {total} triangles; ' + ', '.join(f"{rid} {DET[rid].tris + DTOP[rid].tris}" for rid in DET))
_by = {}
for _part in (DET['projects'], DTOP['projects']):
    for _f, _m in zip(_part.f, _part.m):
        _by[_m] = _by.get(_m, 0) + len(_f) - 2
print('hall by material: ' + ', '.join(f'{k} {v}' for k, v in sorted(_by.items(), key=lambda kv: -kv[1])))

# ---- exhibits: modelled in their own frame, stood where one of them typically goes for the bake
EXHIBIT = {}     # name -> (object, vertex coordinates in its own frame)


def tilt(a):
    c, sn = math.cos(a), math.sin(a)
    return lambda p: (p[0], p[1] * c - p[2] * sn, p[1] * sn + p[2] * c)


def exhibit(name, build, at):
    part = Part(name)
    build(part)
    ob = geo.build_object(part, materials, col)
    local = [c for q in part.v for c in geo.to_bl(q)]
    ob.data.vertices.foreach_set('co', [c for q in part.v for c in geo.to_bl(at(q))])
    ob.data.update()
    EXHIBIT[name] = (ob, local)


exhibit('pedestal', kit.pedestal, xf(30.0, 0, 34.5))
_yaw = math.atan2(-0.78, -0.62)      # an east-wall screen, turned to meet the camera coming down the corridor
exhibit('placard', kit.placard, geo.then(xf(19.35, 1.6, 18.0, _yaw), tilt(-0.1)))
exhibit('placard_arm', kit.placard_arm, xf(19.35, 1.6, 18.0))
for i, pod in enumerate(W['podiums']):
    exhibit(f'podium_{i}', lambda P, h=pod['h']: kit.podium(P, h), xf(pod['x'], 0, pod['z']))
AMR_AT = (33.0, 37.9)
exhibit('amr_body', kit.amr_body, xf(AMR_AT[0], 0, AMR_AT[1]))
exhibit('amr_deck', kit.amr_deck, xf(AMR_AT[0], 0.33, AMR_AT[1]))
exhibit('amr_wheel', kit.amr_wheel, xf(AMR_AT[0], 0.11, AMR_AT[1] + 0.31))
exhibit('amr_tote', kit.EXHIBITS['amr_tote'], xf(AMR_AT[0], 0.356, AMR_AT[1]))
AMR_PARTS = ('amr_body', 'amr_deck', 'amr_wheel', 'amr_tote')

for i, (x, y, z, watts, along_x, length) in enumerate(LAMPS):
    ld = bpy.data.lights.new(f'lamp{i}', 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size, ld.size_y = (length - 0.1, 0.12) if along_x else (0.12, length - 0.1)
    ld.energy = watts
    ld.color = LAMP_COLOR
    ld.spread = math.radians(118)
    lo = bpy.data.objects.new(f'lamp{i}', ld)
    lo.location = geo.to_bl((x, y, z))
    col.objects.link(lo)

# Moonlight on the outside of the building. Every room is sealed by its roof deck, so none of this
# reaches an interior; it is there for the one shot that rises above the roofs, where the wall tops
# and the core's roof would otherwise be a single black mass.
from mathutils import Vector  # noqa: E402

moon = bpy.data.lights.new('moon', 'SUN')
moon.energy = 0.9
moon.color = (0.6, 0.72, 1.0)
moon.angle = math.radians(3)
moon_ob = bpy.data.objects.new('moon', moon)
moon_ob.rotation_euler = Vector(geo.to_bl((-0.5, -0.75, -0.43))).to_track_quat('-Z', 'Y').to_euler()
col.objects.link(moon_ob)

# a trace of night sky, so the outside of the building is not a perfect black
world = bpy.data.worlds.new('night')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.03, 0.045, 0.08, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
scene.world = world

# ------------------------------------------------------------------------------ Cycles
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.get_devices()
for dev in prefs.devices:
    dev.use = dev.type == 'OPTIX'
scene.cycles.device = 'GPU'
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 6
scene.cycles.glossy_bounces = 2
scene.cycles.caustics_reflective = False
scene.cycles.caustics_refractive = False
scene.cycles.use_denoising = True
scene.cycles.sample_clamp_indirect = 8.0
scene.view_settings.view_transform = 'Standard'

if MODE == 'preview':
    scene.cycles.samples = 96
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.view_settings.exposure = float(os.environ.get('EXPOSURE', '0'))
    cam = bpy.data.cameras.new('cam')
    cam.sensor_fit = 'VERTICAL'
    cam.angle_y = math.radians(50)
    cam.clip_start, cam.clip_end = 0.1, 200
    co = bpy.data.objects.new('cam', cam)
    col.objects.link(co)
    scene.camera = co
    for shot in W.get('shots', []):
        if ONLY and shot['name'] not in ONLY:
            continue
        # the roof would hide a shot taken from above it, exactly as the site fades it out
        above = shot['pos'][1]
        for rid in DTOP:
            hide = above > BY_ID[rid]['height'] - 0.3
            for nm in (f'{rid}_top', f'{rid}_lmtop'):
                if nm in OBJ:
                    OBJ[nm].hide_render = hide
        co.location = Vector(geo.to_bl(shot['pos']))
        d = Vector(geo.to_bl(shot['look'])) - co.location
        co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(OUT, f"shot-{shot['name']}.png")
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"rendered {shot['name']} in {time.time() - t0:.1f}s")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'world.blend'))
    sys.exit(0)

# ------------------------------------------------------------------------------ bake
bake = scene.render.bake
bake.use_pass_direct, bake.use_pass_indirect, bake.use_pass_color = True, True, False
bake.margin = GUTTER
bake.margin_type = 'EXTEND'
meta = {'rooms': {}, 'materials': {k: list(v) for k, v in MATS.items()}}


def select(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def bake_vertex(ob, samples):
    me = ob.data
    attr = me.color_attributes.new(name='Bake', type='FLOAT_COLOR', domain='CORNER')
    me.color_attributes.active_color = attr
    scene.cycles.samples = samples
    bake.target = 'VERTEX_COLORS'
    select(ob)
    bpy.ops.object.bake(type='DIFFUSE')
    n = len(attr.data)
    buf = np.empty(n * 4, dtype=np.float32)
    attr.data.foreach_get('color', buf)
    # Stored as a square root. The file quantises this attribute to 10 bits, and light spans a wide
    # range: taking the root first spends those steps evenly on what the eye can tell apart, so a
    # dim corner keeps its gradient. The site squares it back.
    rgb = np.sqrt(np.clip(buf.reshape(n, 4)[:, :3], 0.0, 16.0))
    light = me.attributes.new('_LIGHT', 'FLOAT_VECTOR', 'CORNER')
    light.data.foreach_set('vector', np.ascontiguousarray(rgb).ravel())
    me.color_attributes.remove(me.color_attributes['Bake'])
    return buf.reshape(n, 4)[:, :3]


t_all = time.time()
for ob, _ in EXHIBIT.values():
    ob.hide_render = True
for part in DECAL.values():
    if part.name in OBJ:
        OBJ[part.name].hide_render = True
for r in ROOMS:
    rid = r['id']
    if ONLY and rid not in ONLY:
        continue
    t0 = time.time()
    size = ATLAS[rid]['size']
    img = bpy.data.images.new(f'lm_{rid}', size, size, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    scene.cycles.samples = 384
    bake.target = 'IMAGE_TEXTURES'
    first = True
    for nm in (f'{rid}_lm', f'{rid}_lmtop'):
        ob = OBJ[nm]
        # each object needs its own copies of the materials, pointed at this room's image
        for si, slot in enumerate(ob.material_slots):
            m = slot.material.copy()
            slot.material = m
            node = m.node_tree.nodes.new('ShaderNodeTexImage')
            node.image = img
            m.node_tree.nodes.active = node
        ob.data.uv_layers.active = ob.data.uv_layers['Lightmap']
        select(ob)
        bake.use_clear = first
        bpy.ops.object.bake(type='DIFFUSE')
        first = False
        ob.data.uv_layers.active = ob.data.uv_layers['UVMap']
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    np.save(os.path.join(OUT, f'{rid}-lm.npy'), px.reshape(size, size, 4)[:, :, :3])
    bpy.data.images.remove(img)
    for nm in (f'{rid}_detail', f'{rid}_top'):
        if nm in OBJ:
            bake_vertex(OBJ[nm], 768)
    meta['rooms'][rid] = {'lightmap': size, 'density': ATLAS[rid]['density'], 'height': r['height']}
    print(f'baked {rid} in {time.time() - t0:.1f}s')
if not ONLY:
    bake_vertex(OBJ['exterior'], 256)
    for name, (ob, local) in EXHIBIT.items():
        # alone in the room, except the AMR's own parts, which shade each other
        for other, (o2, _) in EXHIBIT.items():
            o2.hide_render = not (other == name or (name in AMR_PARTS and other in AMR_PARTS))
        bake_vertex(ob, 768)
    for name, (ob, local) in EXHIBIT.items():
        ob.hide_render = False
        ob.data.vertices.foreach_set('co', local)
        ob.data.update()
print(f'all bakes {time.time() - t_all:.1f}s')

# ------------------------------------------------------------------------------ export
def export(path):
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_materials='EXPORT', export_attributes=True, export_vertex_color='NONE', export_texcoords=True, export_normals=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
        export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14,
        export_draco_generic_quantization=10, export_cameras=False, export_lights=False, export_extras=False)


for r in ROOMS:
    rid = r['id']
    if ONLY and rid not in ONLY:
        continue
    bpy.ops.object.select_all(action='DESELECT')
    names = [f'{rid}_lm', f'{rid}_lmtop', f'{rid}_decal', f'{rid}_detail', f'{rid}_top'] + (['exterior'] if rid == 'hero' and not ONLY else [])
    for nm in names:
        if nm in OBJ:
            # the bake gave every slot its own copy; the site looks materials up by their plain name
            for slot in OBJ[nm].material_slots:
                slot.material = materials[slot.material.name.split('.')[0]]
            OBJ[nm].select_set(True)
    export(os.path.join(OUT, f'{rid}.glb'))
    print(f'exported {rid}.glb  {os.path.getsize(os.path.join(OUT, rid + ".glb")) / 1024:.0f} kB')
if not ONLY:
    bpy.ops.object.select_all(action='DESELECT')
    for ob, _ in EXHIBIT.values():
        ob.select_set(True)
    export(os.path.join(OUT, 'exhibits.glb'))
    print(f'exported exhibits.glb  {os.path.getsize(os.path.join(OUT, "exhibits.glb")) / 1024:.0f} kB')
meta['lamps'] = [[round(v, 3) for v in l[:3]] for l in LAMPS]
json.dump(meta, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)
print('DONE')
sys.exit(0)

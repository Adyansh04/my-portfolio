"""
Geometry kernel for the facility builder.

Everything is authored in the site's frame (x east, y up, z south, metres) and converted to
Blender's on the way out, so a coordinate here is the coordinate in lib/mission/*.ts.

A `Part` is a bag of polygons. Primitives append to it directly as vertex lists, which is two
orders of magnitude faster than one bpy.ops call per box when the building has thousands of them,
and it means winding, UVs and smoothing are decided here rather than discovered afterwards.

Winding is counter-clockwise seen from outside. Profiles for `beam` are counter-clockwise in
(side, up) seen from the far end looking back; profiles for `lathe` run bottom to top.
"""
import math
import bpy


def to_bl(p):
    """site (x, y up, z south) -> Blender (x, -z, y). A pure rotation, so winding is preserved."""
    return (p[0], -p[2], p[1])


def xf(x=0.0, y=0.0, z=0.0, yaw=0.0):
    """Local -> site. `yaw` is radians about +Y, the same sense as three.js rotation.y."""
    c, s = math.cos(yaw), math.sin(yaw)

    def f(p):
        return (x + p[0] * c + p[2] * s, y + p[1], z - p[0] * s + p[2] * c)

    return f


ID = xf()


def then(outer, inner):
    return lambda p: outer(inner(p))


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def add3(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def mul(a, k):
    return (a[0] * k, a[1] * k, a[2] * k)


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def norm(a):
    l = math.sqrt(dot(a, a)) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)


def newell(pts):
    nx = ny = nz = 0.0
    n = len(pts)
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        nx += (a[1] - b[1]) * (a[2] + b[2])
        ny += (a[2] - b[2]) * (a[0] + b[0])
        nz += (a[0] - b[0]) * (a[1] + b[1])
    return norm((nx, ny, nz))


class Part:
    def __init__(self, name):
        self.name = name
        self.v = []      # site-space vertices
        self.f = []      # index tuples
        self.m = []      # material name per face
        self.s = []      # smooth flag per face
        self.lm = {}     # face index -> [(u, v) per corner], for lightmapped faces
        self.uv = {}     # face index -> [(u, v) per corner], where the default projection is wrong

    def poly(self, pts, mat, smooth=False, lm=None, uv=None):
        """One polygon with its own vertices (so its shading is its own)."""
        i0 = len(self.v)
        self.v.extend(pts)
        self.f.append(tuple(range(i0, i0 + len(pts))))
        self.m.append(mat)
        self.s.append(smooth)
        k = len(self.f) - 1
        if lm is not None:
            self.lm[k] = list(lm)
        if uv is not None:
            self.uv[k] = list(uv)
        return k

    def shared(self, verts, faces, mat, smooth=True):
        """Faces over shared vertices (so shading runs smoothly across them)."""
        i0 = len(self.v)
        self.v.extend(verts)
        for f in faces:
            self.f.append(tuple(i0 + i for i in f))
            self.m.append(mat)
            self.s.append(smooth)

    @property
    def tris(self):
        return sum(len(f) - 2 for f in self.f)


# ----------------------------------------------------------------------------- profiles

def rect(w, h, c=0.0, cx=0.0, cy=0.0):
    """Rectangle w x h, optionally chamfered, counter-clockwise."""
    a, b = w / 2, h / 2
    if c <= 0:
        pts = [(-a, -b), (a, -b), (a, b), (-a, b)]
    else:
        pts = [(-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c)]
    return [(u + cx, v + cy) for u, v in pts]


def circle(r, n=12, cx=0.0, cy=0.0):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def ibeam(w, h, tf, tw):
    """I section: flange width w, depth h, flange thickness tf, web thickness tw."""
    a, b, t = w / 2, h / 2, tw / 2
    return [(-a, -b), (a, -b), (a, -b + tf), (t, -b + tf), (t, b - tf), (a, b - tf), (a, b), (-a, b),
            (-a, b - tf), (-t, b - tf), (-t, -b + tf), (-a, -b + tf)]


def channel(w, h, t):
    """C section opening toward +u."""
    a, b = w / 2, h / 2
    return [(-a, -b), (a, -b), (a, -b + t), (-a + t, -b + t), (-a + t, b - t), (a, b - t), (a, b), (-a, b)]


# ----------------------------------------------------------------------------- primitives

def box(part, mat, w, h, d, at=ID, c=(0.0, 0.0, 0.0), bevel=0.0):
    """Box w (x) by h (y) by d (z) centred on c. With a bevel every edge is chamfered: 26 faces
    instead of 6, and the chamfer is the highlight that says the edge is real."""
    a, b, e = w / 2, h / 2, d / 2
    if bevel <= 0 or bevel * 2.2 > min(w, h, d):
        def P(sx, sy, sz):
            return at((c[0] + sx * a, c[1] + sy * b, c[2] + sz * e))
        part.poly([P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1)], mat)
        part.poly([P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), P(-1, -1, -1)], mat)
        part.poly([P(-1, 1, -1), P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1)], mat)
        part.poly([P(-1, -1, 1), P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1)], mat)
        part.poly([P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], mat)
        part.poly([P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1)], mat)
        return
    k = bevel
    centre = at(c)

    def V(axis, sx, sy, sz):
        # the corner's vertex lying on the face perpendicular to `axis`
        x = sx * (a if axis == 0 else a - k)
        y = sy * (b if axis == 1 else b - k)
        z = sz * (e if axis == 2 else e - k)
        return at((c[0] + x, c[1] + y, c[2] + z))

    def out(pts):
        n = newell(pts)
        m = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts), sum(p[2] for p in pts) / len(pts))
        if dot(n, sub(m, centre)) < 0:
            pts.reverse()
        part.poly(pts, mat)

    S = (-1, 1)
    for s in S:  # the six faces
        out([V(0, s, -1, -1), V(0, s, 1, -1), V(0, s, 1, 1), V(0, s, -1, 1)])
        out([V(1, -1, s, -1), V(1, 1, s, -1), V(1, 1, s, 1), V(1, -1, s, 1)])
        out([V(2, -1, -1, s), V(2, 1, -1, s), V(2, 1, 1, s), V(2, -1, 1, s)])
    for s in S:  # the twelve edge chamfers
        for t in S:
            out([V(0, s, t, -1), V(0, s, t, 1), V(1, s, t, 1), V(1, s, t, -1)])   # between x and y faces
            out([V(0, s, -1, t), V(0, s, 1, t), V(2, s, 1, t), V(2, s, -1, t)])   # between x and z faces
            out([V(1, -1, s, t), V(1, 1, s, t), V(2, 1, s, t), V(2, -1, s, t)])   # between y and z faces
    for sx in S:  # the eight corners
        for sy in S:
            for sz in S:
                out([V(0, sx, sy, sz), V(1, sx, sy, sz), V(2, sx, sy, sz)])


def beam(part, mat, a, b, prof, up=(0.0, 1.0, 0.0), step=0.9, caps=True, smooth=False):
    """Extrudes a 2D profile from a to b (site space). Split every `step` metres along its length,
    because the lighting on these is stored per vertex and a 16 m chord needs somewhere to keep it."""
    d = sub(b, a)
    length = math.sqrt(dot(d, d))
    if length < 1e-6:
        return
    d = mul(d, 1 / length)
    if abs(dot(d, up)) > 0.98:
        up = (1.0, 0.0, 0.0)
    side = norm(cross(up, d))
    upv = cross(d, side)
    n = max(1, int(math.ceil(length / step))) if step else 1
    m = len(prof)

    def ring(t):
        o = add3(a, mul(d, t))
        return [add3(o, add3(mul(side, u), mul(upv, v))) for u, v in prof]

    rings = [ring(length * i / n) for i in range(n + 1)]
    if smooth:
        verts = [p for r in rings for p in r]
        faces = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)]
        part.shared(verts, faces, mat, True)
    else:
        for i in range(n):
            r0, r1 = rings[i], rings[i + 1]
            for j in range(m):
                k = (j + 1) % m
                part.poly([r0[j], r0[k], r1[k], r1[j]], mat)
    if caps:
        part.poly(list(reversed(rings[0])), mat)
        part.poly(list(rings[-1]), mat)


def rod(part, mat, a, b, r, seg=8, step=0.0, caps=False):
    """A round member between two points, smooth-shaded."""
    beam(part, mat, a, b, circle(r, seg), step=step, caps=caps, smooth=True)


def lathe(part, mat, runs, seg=20, at=ID, caps=(True, True)):
    """Revolves profiles about the local Y axis. `runs` is a list of [(r, y), ...] bottom to top;
    shading is smooth within a run and creased between runs."""
    ang = [2 * math.pi * k / seg for k in range(seg)]
    for run in runs:
        verts = [at((r * math.cos(t), y, r * math.sin(t))) for (r, y) in run for t in ang]
        faces = []
        for i in range(len(run) - 1):
            for k in range(seg):
                k1 = (k + 1) % seg
                faces.append((i * seg + k, (i + 1) * seg + k, (i + 1) * seg + k1, i * seg + k1))
        part.shared(verts, faces, mat, True)
    r0, y0 = runs[0][0]
    r1, y1 = runs[-1][-1]
    if caps[0] and r0 > 1e-6:
        part.poly([at((r0 * math.cos(t), y0, r0 * math.sin(t))) for t in ang], mat)
    if caps[1] and r1 > 1e-6:
        part.poly([at((r1 * math.cos(t), y1, r1 * math.sin(t))) for t in reversed(ang)], mat)


def cyl(part, mat, r, h, at=ID, c=(0.0, 0.0, 0.0), seg=16, bevel=0.0):
    """Upright cylinder centred on c, with optionally rounded rims."""
    y0, y1 = c[1] - h / 2, c[1] + h / 2
    place = then(at, lambda p: (p[0] + c[0], p[1], p[2] + c[2]))
    if bevel > 0:
        lathe(part, mat, [[(r - bevel, y0), (r, y0 + bevel), (r, y1 - bevel), (r - bevel, y1)]], seg, place)
    else:
        lathe(part, mat, [[(r, y0), (r, y1)]], seg, place)


def disc(part, mat, r, y, at=ID, seg=28, r_in=0.0, lm=None):
    """Flat ring or disc facing up. `lm` maps a site (x, z) to lightmap UV for decals on a lit floor."""
    ang = [2 * math.pi * k / seg for k in range(seg)]
    if r_in <= 0:
        pts = [at((r * math.cos(t), y, r * math.sin(t))) for t in reversed(ang)]
        part.poly(pts, mat, lm=[lm(p[0], p[2]) for p in pts] if lm else None)
        return
    for k in range(seg):
        t0, t1 = ang[k], ang[(k + 1) % seg]
        pts = [at((r_in * math.cos(t0), y, r_in * math.sin(t0))), at((r_in * math.cos(t1), y, r_in * math.sin(t1))),
               at((r * math.cos(t1), y, r * math.sin(t1))), at((r * math.cos(t0), y, r * math.sin(t0)))]
        part.poly(pts, mat, lm=[lm(p[0], p[2]) for p in pts] if lm else None)


# ----------------------------------------------------------------------------- to Blender

def build_object(part, materials, collection, lightmapped=False):
    """Turns a Part into a mesh object. UV0 is a metre-scale projection on each face's dominant
    axis (the same triplanar the site used to do on the CPU); UV1 is the lightmap layout."""
    # not the object's name: three.js keeps node and mesh names unique in one namespace, so sharing a
    # name gets one of them a numeric suffix, and which one depends on load order
    me = bpy.data.meshes.new(part.name + '-mesh')
    me.from_pydata([to_bl(p) for p in part.v], [], part.f)
    names = sorted(set(part.m))
    slot = {n: i for i, n in enumerate(names)}
    for n in names:
        me.materials.append(materials[n])
    me.polygons.foreach_set('material_index', [slot[m] for m in part.m])
    me.polygons.foreach_set('use_smooth', part.s)

    uv0 = []
    uv1 = []
    for k, f in enumerate(part.f):
        pts = [part.v[i] for i in f]
        custom = part.uv.get(k)
        if custom:
            for u, v in custom:
                uv0 += (u, v)
        else:
            n = newell(pts)
            ax, ay, az = abs(n[0]), abs(n[1]), abs(n[2])
            for p in pts:
                if ay >= ax and ay >= az:
                    uv0 += (p[0], p[2])
                elif ax >= az:
                    uv0 += (p[2], p[1])
                else:
                    uv0 += (p[0], p[1])
        if lightmapped:
            lm = part.lm.get(k)
            if lm is None:
                raise ValueError(f'{part.name}: face {k} ({part.m[k]}) has no lightmap UVs')
            for u, v in lm:
                uv1 += (u, v)
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv0)
    if lightmapped:
        me.uv_layers.new(name='Lightmap').data.foreach_set('uv', uv1)
    me.update()
    ob = bpy.data.objects.new(part.name, me)
    collection.objects.link(ob)
    return ob

"""
What stands in the facility: the fittings, the structure and the stock.

Every builder appends to a `Part` in the site's frame. Local frames match the placements in
lib/mission/props.ts: origin on the floor (or at the mounting height for anything hung), front
toward +Z, `yaw` about +Y.

Nothing here is a bare box. An edge that is not chamfered has no highlight, and without a highlight
it does not read as an edge: that, more than polygon count, is what made the first version of this
building look like a diagram of itself.
"""
import math
from geo import ID, box, beam, rod, lathe, cyl, disc, rect, circle, ibeam, channel, xf, then


def h01(*k):
    """Deterministic 0..1 hash, so the stock on the racks is the same on every bake."""
    x = 0.0
    for i, v in enumerate(k):
        x += (v + 1.2345) * (12.9898 + 78.233 * i)
    x = math.sin(x) * 43758.5453
    return x - math.floor(x)


def pick(seq, *k):
    return seq[int(h01(*k) * len(seq)) % len(seq)]


# ------------------------------------------------------------------------------ fittings

def luminaire(P, at=ID, drop=0.3, length=1.3):
    """Linear LED high-bay hung on two wires. Origin at the top of the body; `drop` is wire length."""
    L = length
    box(P, 'dark', 0.17, 0.085, L, at, c=(0, -0.045, 0), bevel=0.01)
    for i in range(7):  # heat-sink fins along the spine
        box(P, 'steel', 0.11, 0.022, 0.012, at, c=(0, 0.008, (i - 3) * L / 7.4))
    for s in (-1, 1):
        # reflector wings, splayed
        a = math.radians(24) * s
        c, sn = math.cos(a), math.sin(a)
        wing = then(at, lambda p, c=c, sn=sn, s=s: (p[0] * c - p[1] * sn + s * 0.118, p[0] * sn + p[1] * c - 0.098, p[2]))
        box(P, 'steel', 0.012, 0.11, L, wing, bevel=0.003)
        box(P, 'steel', 0.2, 0.11, 0.016, at, c=(0, -0.05, s * (L / 2 + 0.008)), bevel=0.004)
        rod(P, 'dark', at((0, 0.0, s * L * 0.36)), at((0, drop, s * L * 0.36)), 0.004, 5)
    box(P, 'lens', 0.125, 0.014, L - 0.05, at, c=(0, -0.094, 0), bevel=0.003)


def bollard(P, at=ID):
    lathe(P, 'dark', [[(0.165, 0.0), (0.165, 0.012), (0.155, 0.022)]], 20, at, caps=(False, True))
    lathe(P, 'safety', [[(0.082, 0.02), (0.086, 0.03), (0.086, 0.84), (0.074, 0.875), (0.03, 0.89)]], 20, at, caps=(False, True))
    for y in (0.60, 0.72):
        lathe(P, 'dark', [[(0.088, y - 0.03), (0.0895, y - 0.027), (0.0895, y + 0.027), (0.088, y + 0.03)]], 20, at, caps=(False, False))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        cyl(P, 'steel', 0.011, 0.012, at, c=(0.13 * math.cos(a), 0.028, 0.13 * math.sin(a)), seg=6)


def cabinet(P, at=ID):
    """Control cabinet: plinth, carcass, recessed door, louvres, handle, status plate, gland."""
    box(P, 'steel', 0.78, 0.05, 0.40, at, c=(0, 0.025, 0), bevel=0.006)
    box(P, 'dark', 0.72, 1.72, 0.34, at, c=(0, 0.91, 0), bevel=0.012)
    box(P, 'steel', 0.66, 1.58, 0.02, at, c=(0, 0.91, 0.175), bevel=0.006)
    box(P, 'steel', 0.04, 0.22, 0.03, at, c=(0.26, 0.97, 0.19), bevel=0.006)
    for i in range(7):
        box(P, 'dark', 0.34, 0.012, 0.012, at, c=(-0.10, 1.35 + i * 0.035, 0.187))
    box(P, 'accent', 0.30, 0.10, 0.02, at, c=(-0.10, 0.60, 0.186), bevel=0.004)
    cyl(P, 'steel', 0.035, 0.10, at, c=(0.20, 1.82, 0), seg=12)
    rod(P, 'dark', at((0.20, 1.86, 0)), at((0.20, 2.75, 0)), 0.022, 8)


def extinguisher(P, at=ID):
    """On a wall bracket; the wall is behind it at -Z."""
    box(P, 'steel', 0.16, 0.34, 0.012, at, c=(0, 0.26, -0.088), bevel=0.003)
    lathe(P, 'red', [[(0.04, 0.03), (0.075, 0.055), (0.075, 0.40), (0.045, 0.455), (0.03, 0.47)]], 18, at, caps=(True, True))
    cyl(P, 'dark', 0.028, 0.06, at, c=(0, 0.50, 0), seg=10)
    box(P, 'dark', 0.11, 0.022, 0.024, at, c=(0.05, 0.545, 0), bevel=0.004)
    rod(P, 'dark', at((0.03, 0.50, 0.02)), at((0.085, 0.30, 0.06)), 0.011, 6)
    box(P, 'white', 0.07, 0.09, 0.002, at, c=(0, 0.26, 0.0745))


def cabletray(P, at=ID, length=2.0):
    """Ladder tray with a bundle in it, hung on trapeze brackets. Runs along local Z."""
    L = length
    for s in (-1, 1):
        box(P, 'galv', 0.016, 0.085, L, at, c=(s * 0.19, 0, 0), bevel=0.003)
    n = max(2, int(L / 0.25))
    for i in range(n):
        box(P, 'galv', 0.38, 0.012, 0.028, at, c=(0, -0.032, -L / 2 + (i + 0.5) * L / n))
    for k, (dx, r) in enumerate(((-0.10, 0.026), (-0.03, 0.02), (0.035, 0.03), (0.105, 0.018))):
        rod(P, 'dark' if k % 2 else 'rubber', at((dx, -0.004 + r * 0.2, -L / 2)), at((dx, -0.004 + r * 0.2, L / 2)), r, 6)
    for s in (-1, 1):
        box(P, 'steel', 0.46, 0.022, 0.03, at, c=(0, -0.055, s * L * 0.38))
        for t in (-1, 1):
            rod(P, 'steel', at((t * 0.215, -0.055, s * L * 0.38)), at((t * 0.215, 0.45, s * L * 0.38)), 0.005, 5)


def railing(P, at=ID, length=2.0):
    """Guard rail along local Z: posts on base plates, two rails, a kick plate."""
    L = length - 0.06
    for s in (-1, 1):
        box(P, 'steel', 0.13, 0.012, 0.13, at, c=(0, 0.006, s * L / 2), bevel=0.003)
        rod(P, 'safety', at((0, 0.01, s * L / 2)), at((0, 1.05, s * L / 2)), 0.027, 10, caps=True)
    rod(P, 'safety', at((0, 1.03, -L / 2)), at((0, 1.03, L / 2)), 0.026, 10, step=0.5)
    rod(P, 'safety', at((0, 0.58, -L / 2)), at((0, 0.58, L / 2)), 0.021, 8, step=0.5)
    box(P, 'steel', 0.012, 0.15, L, at, c=(0, 0.095, 0), bevel=0.003)


def chargedock(P, at=ID):
    """AMR charge dock: floor plate, tower, contact shoe, status strip."""
    box(P, 'safety', 0.66, 0.012, 0.50, at, c=(0, 0.006, 0), bevel=0.003)
    box(P, 'dark', 0.60, 0.085, 0.42, at, c=(0, 0.052, 0), bevel=0.01)
    box(P, 'steel', 0.56, 0.54, 0.11, at, c=(0, 0.37, -0.15), bevel=0.012)
    box(P, 'dark', 0.44, 0.30, 0.02, at, c=(0, 0.37, -0.09), bevel=0.004)
    for s in (-1, 1):
        box(P, 'accent', 0.05, 0.14, 0.02, at, c=(s * 0.13, 0.22, -0.08), bevel=0.003)
    box(P, 'accent', 0.30, 0.026, 0.02, at, c=(0, 0.585, -0.09), bevel=0.004)


def chargepost(P, at=ID):
    """The hero robot's docking station: a taller post with a recess for the charge-level bar."""
    box(P, 'steel', 0.42, 0.03, 0.62, at, c=(0, 0.015, 0), bevel=0.006)
    box(P, 'dark', 0.30, 1.38, 0.50, at, c=(0, 0.72, 0), bevel=0.02)
    box(P, 'steel', 0.012, 0.92, 0.16, at, c=(0.152, 0.80, 0), bevel=0.003)
    box(P, 'steel', 0.30, 0.03, 0.50, at, c=(0, 1.425, 0), bevel=0.008)
    box(P, 'dark', 0.10, 0.10, 0.20, at, c=(0.19, 0.20, 0), bevel=0.012)
    for s in (-1, 1):
        box(P, 'accent', 0.03, 0.035, 0.03, at, c=(0.245, 0.20, s * 0.055), bevel=0.004)


KIT = {'highbay': luminaire, 'bollard': bollard, 'cabinet': cabinet, 'extinguisher': extinguisher,
       'cabletray': cabletray, 'railing': railing, 'dock': chargedock}


# ------------------------------------------------------------------------------ structure

def column(P, x, z, h, yaw=0.0, size=0.2, mat='struct'):
    """H column on a bolted base plate."""
    at = xf(x, 0, z, yaw)
    box(P, 'steel', size + 0.12, 0.018, size + 0.12, at, c=(0, 0.009, 0), bevel=0.004)
    for sx in (-1, 1):
        for sz in (-1, 1):
            cyl(P, 'steel', 0.012, 0.014, at, c=(sx * (size / 2 + 0.03), 0.025, sz * (size / 2 + 0.03)), seg=6)
    beam(P, mat, at((0, 0.018, 0)), at((0, h, 0)), ibeam(size, size, 0.016, 0.012), up=at((1, 0, 0)) if False else (1.0, 0.0, 0.0) if abs(math.sin(yaw)) < 0.5 else (0.0, 0.0, 1.0), step=0.7)


def doorway(P, x, z, along_x, w, h, t):
    """Portal round a door opening: jambs centred on the cut edges so they cover them, a lintel,
    and corner guards, because something drives through here."""
    yaw = 0.0 if along_x else math.pi / 2
    at = xf(x, 0, z, yaw)
    depth = t + 0.07
    for s in (-1, 1):
        box(P, 'struct', 0.13, h + 0.065, depth, at, c=(s * w / 2, (h + 0.065) / 2, 0), bevel=0.012)
        for f in (-1, 1):  # corner guards on both faces
            box(P, 'safety', 0.15, 1.05, 0.02, at, c=(s * w / 2, 0.545, f * (depth / 2 + 0.006)), bevel=0.006)
    box(P, 'struct', w + 0.13, 0.13, depth, at, c=(0, h + 0.065, 0), bevel=0.012)
    # threshold plate
    box(P, 'steel', w - 0.13, 0.008, t + 0.3, at, c=(0, 0.004, 0), bevel=0.003)


def joists(P, room, h, spacing=2.2):
    """Open roof structure for a room: I joists across the short span, two channel runners along it."""
    w, d = room['x1'] - room['x0'], room['z1'] - room['z0']
    along_x = w >= d
    long, short = (w, d) if along_x else (d, w)
    n = max(2, round(long / spacing))
    y = h - 0.12
    for i in range(n + 1):
        t = long * i / n
        t = min(max(t, 0.2), long - 0.2)
        if along_x:
            a, b = (room['x0'] + t, y, room['z0'] + 0.13), (room['x0'] + t, y, room['z1'] - 0.13)
        else:
            a, b = (room['x0'] + 0.13, y, room['z0'] + t), (room['x1'] - 0.13, y, room['z0'] + t)
        beam(P, 'struct', a, b, ibeam(0.10, 0.20, 0.012, 0.008), step=0.8)
    for f in (0.24, 0.76):
        if along_x:
            a, b = (room['x0'] + 0.13, y - 0.14, room['z0'] + d * f), (room['x1'] - 0.13, y - 0.14, room['z0'] + d * f)
        else:
            a, b = (room['x0'] + w * f, y - 0.14, room['z0'] + 0.13), (room['x0'] + w * f, y - 0.14, room['z1'] - 0.13)
        beam(P, 'struct', a, b, channel(0.05, 0.08, 0.008), step=0.9)


def duct(P, a, b, r=0.18, hang_to=None, mat='galv'):
    """Spiral duct between two points with flange rings and (optionally) hangers up to `hang_to`."""
    rod(P, mat, a, b, r, 14, step=1.0, caps=True)
    dx, dy, dz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    L = math.sqrt(dx * dx + dy * dy + dz * dz)
    n = max(1, int(L / 1.5))
    for i in range(n + 1):
        t = i / n
        c = (a[0] + dx * t, a[1] + dy * t, a[2] + dz * t)
        u = (dx / L, dy / L, dz / L)
        rod(P, 'steel', (c[0] - u[0] * 0.012, c[1] - u[1] * 0.012, c[2] - u[2] * 0.012), (c[0] + u[0] * 0.012, c[1] + u[1] * 0.012, c[2] + u[2] * 0.012), r + 0.014, 14)
        if hang_to is not None and i % 2 == 0:
            for s in (-1, 1):
                side = (-u[2] * s * (r + 0.02), 0, u[0] * s * (r + 0.02))
                rod(P, 'steel', (c[0] + side[0], c[1], c[2] + side[2]), (c[0] + side[0], hang_to, c[2] + side[2]), 0.005, 5)


def truss(P, x, z0, z1, y_bot, y_top):
    """Warren truss across the hall at x: square chords, tube verticals and diagonals."""
    for y in (y_bot, y_top):
        beam(P, 'struct', (x, y, z0), (x, y, z1), rect(0.10, 0.10, 0.012), step=0.8)
    n = max(4, round((z1 - z0) / 1.6))
    for i in range(n + 1):
        z = z0 + (z1 - z0) * i / n
        zc = min(max(z, z0 + 0.06), z1 - 0.06)
        beam(P, 'struct', (x, y_bot + 0.05, zc), (x, y_top - 0.05, zc), rect(0.06, 0.06, 0.006), up=(1, 0, 0), step=0)
        if i < n:
            zn = z0 + (z1 - z0) * (i + 1) / n
            a, b = ((x, y_bot + 0.05, zc), (x, y_top - 0.05, zn)) if i % 2 == 0 else ((x, y_top - 0.05, zc), (x, y_bot + 0.05, zn))
            beam(P, 'struct', a, b, rect(0.05, 0.05, 0.005), up=(1, 0, 0), step=0)
    for z in (z0, z1):  # bearing plates where it lands on the wall
        box(P, 'steel', 0.26, 0.02, 0.2, c=(x, y_bot - 0.06, z + (0.1 if z == z0 else -0.1)), bevel=0.004)


def tote(P, at, w=0.60, h=0.30, d=0.40, mat='crate_a', fine=True):
    """Euro container: tapered body, a rim that overhangs it, grip slots. `fine` is for the ones
    the camera gets close to; the hundreds up on the racking do without the grips and the rim bevel."""
    box(P, mat, w - 0.03, h - 0.03, d - 0.03, at, c=(0, (h - 0.03) / 2, 0), bevel=0.014)
    box(P, mat, w, 0.034, d, at, c=(0, h - 0.017, 0), bevel=0.007 if fine else 0.0)
    if fine:
        for s in (-1, 1):
            box(P, 'rubber', 0.012, 0.035, 0.13, at, c=(s * (w / 2 - 0.016), h - 0.075, 0))


def pallet(P, at, full=True):
    """EUR pallet, 1.2 x 0.8. `full` models every board; racks get the short form."""
    if not full:
        box(P, 'wood', 1.2, 0.03, 0.8, at, c=(0, 0.129, 0))
        for dz in (-0.35, 0, 0.35):
            box(P, 'wood', 1.2, 0.1, 0.1, at, c=(0, 0.064, dz))
        return
    for i in range(5):
        box(P, 'wood', 1.2, 0.022, 0.145 if i % 2 == 0 else 0.1, at, c=(0, 0.133, -0.3275 + i * 0.16375))
    for dx in (-0.5275, 0, 0.5275):
        box(P, 'wood', 0.145, 0.022, 0.8, at, c=(dx, 0.111, 0))
        for dz in (-0.35, 0, 0.35):
            box(P, 'wood', 0.145, 0.078, 0.1, at, c=(dx, 0.061, dz))
    for dz in (-0.35, 0, 0.35):
        box(P, 'wood', 1.2, 0.022, 0.1, at, c=(0, 0.011, dz))


def load(P, at, kind, seed, fine=True):
    """Something sitting on a pallet. Returns the height it reaches."""
    if kind == 'totes':
        rows = 1 + int(h01(seed, 1) * 2.6)
        for r in range(rows):
            for ix in (-1, 1):
                for iz in (-1, 1):
                    if r == rows - 1 and h01(seed, r, ix, iz) < 0.25:
                        continue
                    j = (h01(seed, r, ix, iz, 7) - 0.5) * 0.02
                    tote(P, then(at, xf(ix * 0.3 + j, 0.144 + r * 0.302, iz * 0.2, (h01(seed, r, ix) - 0.5) * 0.05)),
                         mat=pick(('crate_a', 'crate_a', 'crate_b', 'crate_c'), seed, r, ix, iz), fine=fine)
        return 0.144 + rows * 0.302
    if kind == 'carton':
        hh = 0.55 + h01(seed, 3) * 0.5
        box(P, 'carton', 1.12, hh, 0.74, at, c=(0, 0.144 + hh / 2, 0), bevel=0.012)
        box(P, 'white', 0.22, 0.14, 0.002, at, c=(0.3, 0.144 + hh * 0.62, 0.371))
        return 0.144 + hh
    if kind == 'wrap':
        hh = 0.7 + h01(seed, 4) * 0.45
        box(P, 'wrap', 1.16, hh, 0.78, at, c=(0, 0.144 + hh / 2, 0), bevel=0.04)
        return 0.144 + hh
    if kind == 'cartons':
        y = 0.144
        for r in range(2 + int(h01(seed, 5) * 1.6)):
            for ix in (-1, 1):
                hh = 0.32
                box(P, 'carton', 0.56, hh, 0.72, at, c=(ix * 0.29, y + hh / 2, (h01(seed, r, ix, 9) - 0.5) * 0.03), bevel=0.01)
            y += 0.325
        return y
    return 0.144


def rack_frame(P, x, z, yaw, depth, height):
    """One upright frame of pallet racking: two posts, footplates, horizontal and diagonal bracing."""
    at = xf(x, 0, z, yaw)
    for s in (-1, 1):
        zz = s * (depth / 2 - 0.045)
        box(P, 'steel', 0.13, 0.01, 0.12, at, c=(0, 0.005, zz), bevel=0.002)
        beam(P, 'rack', at((0, 0.01, zz)), at((0, height, zz)), channel(0.07, 0.09, 0.006), up=at((1, 0, 0)) if False else None or (1.0, 0.0, 0.0), step=0.7)
    n = max(2, int(height / 0.75))
    for i in range(n + 1):
        y = 0.12 + (height - 0.2) * i / n
        box(P, 'rack', 0.022, 0.03, depth - 0.14, at, c=(0, y, 0))
        if i < n:
            y1 = 0.12 + (height - 0.2) * (i + 1) / n
            a, b = ((0, y, -(depth / 2 - 0.07)), (0, y1, depth / 2 - 0.07)) if i % 2 == 0 else ((0, y, depth / 2 - 0.07), (0, y1, -(depth / 2 - 0.07)))
            beam(P, 'rack', at(a), at(b), rect(0.02, 0.028), up=(1.0, 0.0, 0.0), step=0)


def rack_bay(P, x, z, yaw, width, depth, levels, seed, stock=True):
    """The beams, decks and stock of one bay between two frames. Open face toward local -Z...
    (the wall is behind it at +Z for yaw 0 racks on the north wall)."""
    at = xf(x, 0, z, yaw)
    for li, y in enumerate(levels):
        for s in (-1, 1):
            beam(P, 'safety2', at((-width / 2 + 0.04, y - 0.055, s * (depth / 2 - 0.02))), at((width / 2 - 0.04, y - 0.055, s * (depth / 2 - 0.02))),
                 rect(0.045, 0.10, 0.006), step=0.8)
        box(P, 'galv', width - 0.1, 0.012, depth - 0.06, at, c=(0, y + 0.002, 0))
        if not stock:
            continue
        for pos in (-1, 1):
            r = h01(seed, li, pos)
            if r < 0.14:
                continue
            kind = 'totes' if r < 0.5 else 'cartons' if r < 0.68 else 'carton' if r < 0.84 else 'wrap'
            where = then(at, xf(pos * width * 0.25, y + 0.008, 0, (h01(seed, li, pos, 2) - 0.5) * 0.04))
            # a rack is 0.55 deep here, so pallets go in long side on and the load is trimmed to it
            small = then(where, lambda p: (p[0] * 0.86, p[1], p[2] * 0.62))
            pallet(P, small, full=False)
            load(P, small, kind, seed * 31 + li * 7 + pos, fine=False)


def archive_rack(P, x, z, yaw, length=2.5, depth=0.45, height=2.2, shelves=4, per=5):
    """Steel shelving with archive boxes; open face toward local +X."""
    at = xf(x, 0, z, yaw)
    for sx in (-1, 1):
        for sz in (-1, 1):
            beam(P, 'rack', at((sx * (depth / 2 - 0.02), 0, sz * (length / 2 - 0.02))), at((sx * (depth / 2 - 0.02), height, sz * (length / 2 - 0.02))),
                 rect(0.04, 0.04, 0.005), up=(1.0, 0.0, 0.0), step=0.7)
    for sz in (-1, 1):
        box(P, 'dark', depth - 0.05, height - 0.1, 0.012, at, c=(0, height / 2, sz * (length / 2 - 0.02)))
    for s in range(shelves + 1):
        box(P, 'steel', depth, 0.03, length - 0.02, at, c=(0, 0.08 + s * 0.5, 0), bevel=0.004)
    for s in range(shelves):
        for b in range(per):
            hh = 0.31 + ((s + b) % 3) * 0.028
            zz = -1.0 + b * 0.5 + ((s * 7 + b * 3) % 5) * 0.01
            if (s * 5 + b * 3) % 11 == 0:
                continue
            box(P, pick(('archive', 'archive', 'archive2'), s, b), 0.36, hh, 0.42, at, c=(0, 0.095 + s * 0.5 + hh / 2, zz), bevel=0.008)
            box(P, 'white', 0.002, 0.07, 0.2, at, c=(0.181, 0.095 + s * 0.5 + hh * 0.6, zz))


def loading_door(P, x, z, yaw, width=4.2, height=4.2):
    """Sectional overhead door set into a wall: ribbed leaf, frame, guide rails, a kick strip."""
    at = xf(x, 0, z, yaw)
    box(P, 'struct', 0.16, height + 0.16, 0.12, at, c=(-width / 2 - 0.08, (height + 0.16) / 2, 0), bevel=0.012)
    box(P, 'struct', 0.16, height + 0.16, 0.12, at, c=(width / 2 + 0.08, (height + 0.16) / 2, 0), bevel=0.012)
    box(P, 'struct', width + 0.32, 0.16, 0.12, at, c=(0, height + 0.08, 0), bevel=0.012)
    n = 8
    for i in range(n):
        y = height * (i + 0.5) / n
        box(P, 'galv', width, height / n - 0.012, 0.045, at, c=(0, y, 0.0), bevel=0.01)
        for k in (-0.3, 0.3):
            box(P, 'galv', width - 0.2, 0.03, 0.012, at, c=(0, y + k * height / n * 0.55, 0.026))
    box(P, 'safety', width, 0.1, 0.05, at, c=(0, 0.06, 0.006), bevel=0.008)
    box(P, 'dark', 0.9, 0.35, 0.014, at, c=(0, height * 0.56, 0.03), bevel=0.004)


def conduit_run(P, a, b, y, off, n=3, drop_every=0.0):
    """Parallel conduits on wall clips between two points along a wall (site space)."""
    dx, dz = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dz)
    ux, uz = dx / L, dz / L
    nx, nz = off  # into the room
    for k in range(n):
        yy = y + k * 0.05
        rod(P, 'galv', (a[0] + nx * 0.035, yy, a[1] + nz * 0.035), (b[0] + nx * 0.035, yy, b[1] + nz * 0.035), 0.012, 6, step=1.0)
    m = max(2, int(L / 1.2))
    for i in range(m + 1):
        t = L * i / m
        c = (a[0] + ux * t + nx * 0.02, y + (n - 1) * 0.025, a[1] + uz * t + nz * 0.02)
        box(P, 'steel', 0.03 if abs(ux) > 0.5 else 0.04, n * 0.05 + 0.03, 0.04 if abs(ux) > 0.5 else 0.03, c=c)

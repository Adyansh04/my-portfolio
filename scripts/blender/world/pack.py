"""
Packs a bake into what the site loads.

    python3 scripts/blender/world/pack.py /tmp/world public/world

Blender leaves one float lightmap per room as .npy (linear radiance, rows bottom-up) next to the
GLBs. A lightmap is smooth, so it compresses very well, but it is also high dynamic range: under a
lamp it is twenty times brighter than in a corner. So every map is divided by one shared maximum
and stored with the sRGB curve, which spends the 8 bits where the eye needs them, in the dark. The
site reads them as sRGB textures (the GPU undoes the curve for free) and multiplies by that maximum.
"""
import json
import os
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image

SRC, DST = sys.argv[1], sys.argv[2]
QUALITY = int(sys.argv[3]) if len(sys.argv) > 3 else 90
META = sys.argv[4] if len(sys.argv) > 4 else 'lib/mission/world-meta.json'
os.makedirs(DST, exist_ok=True)
meta = json.load(open(os.path.join(SRC, 'meta.json')))

maps = {rid: np.load(os.path.join(SRC, f'{rid}-lm.npy'))[::-1] for rid in meta['rooms']}
lum = np.concatenate([(m @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)).ravel() for m in maps.values()])
lit = lum[lum > 1e-5]
# The texels right against an accent strip are several times brighter than anything else, and the
# strip itself is drawn over them at full brightness anyway. Letting them set the range would spend
# most of the 8 bits on a band a few centimetres tall, so the top 1% clips instead.
lm_max = float(np.percentile(lit, 99.0) * 1.25)
print(f'lightmap range: median {np.median(lit):.3f}, p99.8 {np.percentile(lit, 99.8):.3f}, max {lit.max():.2f} -> scale {lm_max:.3f}')


def srgb(x):
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


total = 0
for rid, m in maps.items():
    img = Image.fromarray((srgb(m / lm_max) * 255.0 + 0.5).astype(np.uint8), 'RGB')
    out = os.path.join(DST, f'{rid}-lm.webp')
    img.save(out, 'WEBP', quality=QUALITY, method=6)
    glb = os.path.join(DST, f'{rid}.glb')
    shutil.copyfile(os.path.join(SRC, f'{rid}.glb'), glb)
    total += os.path.getsize(out) + os.path.getsize(glb)
    print(f'{rid:<12} lightmap {m.shape[1]}px {os.path.getsize(out) / 1024:6.0f} kB   model {os.path.getsize(glb) / 1024:6.0f} kB')

import hashlib  # noqa: E402

shutil.copyfile(os.path.join(SRC, 'exhibits.glb'), os.path.join(DST, 'exhibits.glb'))
total += os.path.getsize(os.path.join(DST, 'exhibits.glb'))
print(f'exhibits     model {os.path.getsize(os.path.join(DST, "exhibits.glb")) / 1024:6.0f} kB')

digest = hashlib.sha1()
for rid in maps:
    for name in (f'{rid}-lm.webp', f'{rid}.glb'):
        digest.update(open(os.path.join(DST, name), 'rb').read())
digest.update(open(os.path.join(DST, 'exhibits.glb'), 'rb').read())
# the version goes on every URL, so a new bake is never mixed with a cached piece of the old one
out = {'version': digest.hexdigest()[:8], 'lmMax': round(lm_max, 4), 'rooms': meta['rooms'], 'lamps': meta['lamps']}
json.dump(out, open(META, 'w'), indent=1)
print(f'total {total / 1048576:.2f} MB -> {DST}; version {out["version"]} -> {META}')

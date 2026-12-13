"""Side-by-side sheet: the approved garment and the rebuilt one, painted the same way on the body.

Run: python3 -I tests/sheet.py <item> <reference pattern with {d}> <out.png>
"""
import sys, os, json
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tools'))
from garment import paint, ROOT
from bodymap import BASE, BASE_BY_DIR, F

item, ref, out = sys.argv[1], sys.argv[2], sys.argv[3]
recipe = json.load(open(os.path.join(ROOT, 'items', item + '.json')))
rows = []
for d in ('right', 'down', 'up'):
    body = np.asarray(Image.open(BASE_BY_DIR.get(d, BASE.format(d))).convert('RGBA'))
    new = np.asarray(Image.open(os.path.join(ROOT, 'build', 'items', item, f'{d}_mask.png'))) > 127
    old = np.asarray(Image.open(ref.format(d=d)).convert('RGBA'))[..., 3] > 127
    for m in (old, new):
        im = Image.new('RGBA', (5 * F, F), (106, 138, 74, 255))
        im.alpha_composite(Image.fromarray(body)); im.alpha_composite(Image.fromarray(paint(m, body, recipe)))
        rows.append(im.crop((0, 380, 5 * F, 1000)).resize((1600, 194), Image.LANCZOS))
sheet = Image.new('RGB', (1600, 194 * 6 + 5 * 6), 'white')
for i, r in enumerate(rows):
    sheet.paste(r.convert('RGB'), (0, i * 199))
sheet.save(out)

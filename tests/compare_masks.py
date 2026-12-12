"""Compare a built garment's masks with reference masks (e.g. the approved trousers).

Prints overlap (IoU) per frame and writes a diff sheet: grey = both agree, red = only in the
reference, blue = only in the new build.

Run: python3 -I tests/compare_masks.py <built dir> <reference pattern with {d}>
"""
import sys, os
import numpy as np
from PIL import Image

built, ref = sys.argv[1], sys.argv[2]
F = 1024
rows = []
for d in ('right', 'down', 'up'):
    a = np.asarray(Image.open(os.path.join(built, f'{d}_mask.png'))) > 127
    r = np.asarray(Image.open(ref.format(d=d)).convert('RGBA'))[..., 3] > 127
    ious = []
    for f in range(5):
        sl = slice(f * F, (f + 1) * F)
        i = (a[:, sl] & r[:, sl]).sum(); u = (a[:, sl] | r[:, sl]).sum()
        ious.append(i / max(u, 1))
    print(d, ' '.join(f'{v:.3f}' for v in ious), ' only-ref px', int((r & ~a).sum()), ' only-new px', int((a & ~r).sum()))
    img = np.full(a.shape + (3,), 255, np.uint8)
    img[a & r] = (170, 170, 170); img[r & ~a] = (220, 30, 30); img[a & ~r] = (30, 60, 230)
    rows.append(Image.fromarray(img).resize((2000, 400), Image.NEAREST))
sheet = Image.new('RGB', (2000, 1200), 'white')
for i, im in enumerate(rows):
    sheet.paste(im, (0, i * 400))
sheet.save(os.path.join(built, 'diff_vs_reference.png'))

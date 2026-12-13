"""Walk V2 (side view): new walk 3 = walk 1's lower body (briefs and legs) + walk 3's upper body (torso, head, arms).
Walk 4 = walk 2 (the two passing frames of a 4-frame walk are the same pose). Walks 1, 2 and idle unchanged.
Writes art/walk_v2/base_right_5x1_1024.png (V1 stays in art/gear_kit/base_1024).

    python3 tools/walk_v2.py
"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from bodymap import PARTS

F = 1024
ROOT = os.path.join(os.path.dirname(__file__), '..')
V1 = os.path.join(ROOT, 'art/gear_kit/base_1024/base_right_5x1_1024.png')
LABELS = os.path.join(ROOT, 'build/bodymap/right_labels.png')   # labels of the V1 frames
OUT = os.path.join(ROOT, 'art/walk_v2')


def new_walk3(sheet, labels):
    w1, l1 = sheet[:, 0:F], labels[:, 0:F]
    w3, l3 = sheet[:, 2 * F:3 * F], labels[:, 2 * F:3 * F]
    legs = np.isin(l1, [v for k, v in PARTS.items() if k.startswith('leg')])
    pelvis = l1 == PARTS['pelvis']
    lower = legs | pelvis
    # the join: per column, the top of walk 1's briefs/legs; walk 3's torso is used above it
    yy = np.mgrid[0:F, 0:F][0]
    top = np.where(lower.any(0), np.argmax(lower, 0), F).astype(float)
    # columns with no briefs or legs (in front of or behind the hips): the join's height carried on from the
    # nearest column that has them, so nothing of walk 3 below the waist comes along (its old lifted leg)
    cols = np.where(lower.any(0))[0]
    top = np.interp(np.arange(F), cols, top[cols])
    above = yy < top[None, :]
    arm = lambda s: np.isin(l3, [PARTS[f'arm{s}_{p}'] for p in ('upper', 'fore', 'hand')])
    # walk 3: arm B is the near arm (forward, across the chest), arm A the far arm (behind the body)
    far, near = arm('A'), arm('B')
    trunk3 = np.isin(l3, [PARTS[k] for k in ('head', 'neck', 'chest', 'belly', 'pelvis')]) & above
    out = np.zeros_like(w1)
    for layer, src in ((far, w3), (trunk3, w3), (lower, w1), (near, w3)):
        out[layer] = src[layer]
    # small gaps left where the two frames meet: filled from walk 1, then walk 3
    import scipy.ndimage as nd
    a = out[..., 3] > 127
    gap = nd.binary_fill_holes(a) & ~a
    lbg, n = nd.label(gap)
    for i in range(1, n + 1):
        g = lbg == i
        if g.sum() > 400:
            continue
        for src in (w1, w3):
            take = g & (src[..., 3] > 127)
            out[take] = src[take]; g &= ~take
    # along the join, a sliver of walk 3's old waist edge can sit a pixel or two off walk 1's outline: close
    # the gap with outline colour
    band = np.abs(yy - top[None, :]) < 30
    a = out[..., 3] > 127
    closed = nd.binary_closing(a, iterations=3) & band & ~a
    out[closed] = (38, 24, 18, 255)
    # pinholes of background left along the join
    a = out[..., 3] > 127
    lbh, nh = nd.label(~a & nd.binary_dilation(band, iterations=8))
    for i in range(1, nh + 1):
        h = lbh == i
        if h.sum() < 40 and not (h[0].any() or h[:, 0].any()):
            out[h] = (38, 24, 18, 255)
    # edges the join exposes that were hidden inside the source frame (e.g. the front of the briefs, which
    # walk 1's arm covered) have no drawn outline: ink them, as thick as the art's own outline
    a = out[..., 3] > 127
    edge = a & ~nd.binary_erosion(a, iterations=3)
    src_alpha = np.where(lower[..., None], w1[..., 3:4], w3[..., 3:4])[..., 0] > 127
    hidden = nd.binary_erosion(src_alpha, iterations=5)
    dark = out[..., :3].astype(int).sum(2) < 200
    new_edge = edge & hidden & ~dark
    out[new_edge, :3] = (38, 24, 18)
    return out


def main():
    sheet = np.asarray(Image.open(V1).convert('RGBA'))
    labels = np.asarray(Image.open(LABELS))
    frames = [sheet[:, f * F:(f + 1) * F] for f in range(5)]
    frames[2] = new_walk3(sheet, labels)
    frames[3] = frames[1].copy()
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(np.hstack(frames)).save(os.path.join(OUT, 'base_right_5x1_1024.png'))
    print('wrote', os.path.join(OUT, 'base_right_5x1_1024.png'))


if __name__ == '__main__':
    main()

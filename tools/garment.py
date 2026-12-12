"""Build a garment's overlay frames from its recipe and the body-part maps.

A recipe (items/<name>.json) says which body parts the garment covers and how its edges are cut.
Because the body maps label the part you can see at each pixel, anything in front of a covered
part (a fist on the hip, the far leg's foot) is simply not covered: no per-frame patches.

Recipe fields
  covers   body parts the cloth lies on (names from build/bodymap/parts.json)
  waist    {"above_briefs": px} also covers the belly up to this far above the top of the briefs
  cuffs    {"side": {"up": px, "bow": px}, "front": {...}}  the hem at each ankle: cut square
           across the shin, `up` px above the ankle landmark, curving `bow` px at the middle
  cuff_at_pinch {"bow": px}  for arm gear: stop at each wrist's narrowest point, with a curved edge
  grow_into {"parts": [...], "px": n}  also cover those parts up to n px from the covered area
           (a glove's cuff riding up the forearm)
  keep_lines {"dark": n, "strength": k}  redraw the body's own lines (thumb, knuckles) inside the cloth
  colour, shade, outline  how to paint it (flat cloth shaded by the body's own light and dark,
           with an ink outline `outline` px wide around the edge)

Output: build/items/<name>/<dir>_mask.png and <dir>_overlay.png (5 frames of 1024, like the body).

Run: python3 -I tools/garment.py items/trousers.json
"""
import os, sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from landmarks import load
from bodymap import PARTS, F, BASE, OUT as MAPS, mirror

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIRS = ('right', 'down', 'up', 'left')
SIDE = {'right', 'left'}


def maps(d):
    g = lambda n: np.asarray(Image.open(os.path.join(MAPS, f'{d}_{n}.png')))
    return g('labels'), g('ink') > 0, g('briefs') > 0


def hem_keep(fr, leg, up, bow, front_view):
    """Pixels on the body side of one leg's hem line (above the cuff)."""
    hip, knee, ankle = [np.array(p, float) for p in fr['l' + leg][:3]]
    yy, xx = np.mgrid[0:F, 0:F].astype(float)
    if front_view:                                    # front/back: a level hem
        axis = np.array([0., 1.])
    else:                                             # side: square across the shin
        axis = (ankle - knee) / max(np.hypot(*(ankle - knee)), 1)
    c = ankle - axis * up
    along = (xx - c[0]) * axis[0] + (yy - c[1]) * axis[1]
    across = (xx - c[0]) * -axis[1] + (yy - c[1]) * axis[0]
    curve = bow * (1 - np.clip((across / 60) ** 2, 0, 1))   # the middle of the cuff dips a little
    return along < curve


def frame_mask(lab, ink, briefs, fr, recipe, front_view):
    covers = [PARTS[n] for n in recipe['covers']]
    m = np.isin(lab, covers)
    view = 'front' if front_view else 'side'
    pick = lambda v: v[view] if isinstance(v, dict) else v      # a value can differ for side and front views
    cp = recipe.get('cuff_at_pinch')
    if cp:
        m &= ~pinch_cut(lab, fr, cp.get('bow', 6), cp.get('parts', 'arm'))
    grow = recipe.get('grow_into')
    if grow:
        # reach a little way onto neighbouring parts, e.g. a glove's cuff onto the forearm
        near = nd.distance_transform_edt(~m)
        m |= np.isin(lab, [PARTS[n] for n in grow['parts']]) & (near <= grow['px'])
    w = recipe.get('waist', {}).get('above_briefs')
    w = pick(w) if w is not None else None
    if w is not None and briefs.any():
        # the waistband runs straight: a line fitted along the top of the briefs, raised by w
        ys, xs = np.where(briefs)
        cols = np.unique(xs)
        tops = np.array([ys[xs == c].min() for c in cols])
        lo, hi = np.percentile(cols, [15, 85])
        keep = (cols >= lo) & (cols <= hi)
        k_, b_ = np.polyfit(cols[keep], tops[keep], 1) if not front_view else (0.0, np.percentile(tops[keep], 10))
        yy, xx = np.mgrid[0:F, 0:F]
        trunk = np.isin(lab, [PARTS['belly'], PARTS['pelvis']])
        line = k_ * xx + b_ - w
        span = (xx >= cols.min() - 12) & (xx <= cols.max() + 12)      # don't run the line past the hips
        m |= (yy >= line) & trunk & span
        m &= ~((yy < line) & trunk & ~briefs)
        m |= briefs & np.isin(lab, [PARTS['pelvis']])               # the briefs are always covered
    br = recipe.get('crotch_bridge')
    if br:
        # cloth spans the gap between the legs, from the crotch down `br` px
        pel = np.where(np.isin(lab, [PARTS['pelvis']]))
        if len(pel[0]):
            yc = int(np.percentile(pel[0], 98))
            band = slice(max(yc - 40, 0), yc + br)
            closed = nd.binary_closing(m[band], structure=np.ones((1, 41)))
            m[band] |= closed & (lab[band] == 0)        # only across the empty gap, never over a hand
    cuffs = recipe.get('cuffs')
    if cuffs:
        cf = cuffs['front' if front_view else 'side']
        # each leg's own pixels are cut at its own hem; the trunk is not cut
        # which leg a pixel belongs to, for its hem: the nearer shin line (labels can swap legs low down)
        yy, xx = np.mgrid[0:F, 0:F].astype(float)
        from bodymap import seg_dist
        dist = {g: np.minimum(seg_dist(xx, yy, *fr['l' + g][1:3]), seg_dist(xx, yy, *fr['l' + g][2:4])) for g in 'AB'}
        legpx = lab >= 30
        for leg, other in (('A', 'B'), ('B', 'A')):
            mine = legpx & (dist[leg] <= dist[other])
            m &= ~mine | hem_keep(fr, leg, cf['up'], cf['bow'], front_view)
        knee_y = max(fr['lA'][1][1], fr['lB'][1][1])
        m &= ~((lab > 0) & (lab < 10) & (yy > knee_y))   # nothing from the trunk below the knees
    # the cloth sits a hair proud of the skin: grow it into the empty background only
    bulge = pick(recipe.get('bulge', 0))
    if bulge:
        m |= nd.binary_dilation(m, iterations=bulge) & (lab == 0)
    # tidy: no specks, no pinholes
    m = nd.binary_opening(m, iterations=1)
    holes = nd.binary_fill_holes(m) & ~m
    lb, n = nd.label(holes)
    if n:
        sz = nd.sum(holes, lb, range(1, n + 1))
        m |= np.isin(lb, [i + 1 for i, v in enumerate(sz) if v < 60])
    lb, n = nd.label(m)
    if n:
        sz = nd.sum(m, lb, range(1, n + 1))
        m &= np.isin(lb, [i + 1 for i, v in enumerate(sz) if v >= 300])
    return m


def pinch_cut(lab, fr, bow, prefix='arm'):
    """Everything on the elbow side of each wrist's pinch point: the narrowest place between the middle of
    the forearm and the fist, measured across the arm. The cut curves: it sits exactly on the pinch at
    the arm's edges and bows `bow` px toward the hand in the middle, so a cuff is never a straight line
    and never reaches past the pinch."""
    yy, xx = np.mgrid[0:F, 0:F].astype(float)
    cut = np.zeros((F, F), bool)
    for s in 'AB':
        pts = [np.array(p, float) for p in fr['a' + s]]
        el, wr = pts[1], pts[2]
        kn = pts[3] if len(pts) > 3 else wr + (wr - el) * .5
        arm = np.isin(lab, [PARTS[f'arm{s}_fore'], PARTS[f'arm{s}_hand']])
        if not arm.any():
            continue
        u = (kn - el) / max(np.hypot(*(kn - el)), 1); v = np.array([-u[1], u[0]])
        along = (xx - el[0]) * u[0] + (yy - el[1]) * u[1]
        across = (xx - el[0]) * v[0] + (yy - el[1]) * v[1]
        L_wr = (wr - el) @ u; L_kn = (kn - el) @ u
        lo, hi = L_wr * .55, L_wr + (L_kn - L_wr) * .15
        ks = np.arange(int(lo), int(hi) + 1)
        widths = np.array([(arm & (np.abs(along - k) < .5)).sum() for k in ks], float)
        if not len(ks) or widths.max() == 0:
            continue
        widths[widths == 0] = widths.max()             # hidden rows don't count as narrow
        sm = np.convolve(widths, np.ones(5) / 5, mode='same')
        k0 = ks[int(np.argmin(sm))]
        hand = lab == PARTS[f'arm{s}_hand']
        if hand.any() and (hand & (along < k0)).sum() > .2 * hand.sum():
            k0 = L_wr          # no clear pinch (a fist coming toward the viewer): use the placed wrist
        row = arm & (np.abs(along - k0) < 1.5)
        mid = np.median(across[row]) if row.any() else 0.
        hw = max((across[row].max() - across[row].min()) / 2, 18) if row.any() else 24.
        depth = bow + .15 * hw                         # wider cuffs curve more, so none reads as straight
        curve = depth * (1 - np.clip(((across - mid) / hw) ** 2, 0, 1))
        cut |= arm & (along < k0 + curve)
    return cut


def paint(mask, body, recipe):
    """Flat cloth, lit by the body's own shading, with an ink outline."""
    col = np.array([int(recipe['colour'][i:i + 2], 16) for i in (1, 3, 5)], float)
    lum = body[..., :3].astype(float).mean(2)
    k = recipe.get('shade', .55)
    light = np.clip(lum / max(np.percentile(lum[mask], 70) if mask.any() else 1, 1), 0, 1.25)
    rgb = col * (1 - k + k * light)[..., None]
    ow = recipe.get('outline', 3)
    edge = mask & ~nd.binary_erosion(mask, iterations=ow)
    rgb[edge] = (24, 18, 18)
    keep = recipe.get('keep_lines')
    if keep:
        # carry the body's own drawn lines through the cloth (a thumb, the knuckles), as a darker shade of
        # the cloth so they read as folds of the glove, not as skin
        ink = (body[..., :3].astype(int).sum(2) < keep.get('dark', 260)) & (body[..., 3] > 127)
        inner = ink & nd.binary_erosion(mask, iterations=ow + 1)
        rgb[inner] = rgb[inner] * keep.get('strength', .45)
    out = np.zeros(mask.shape + (4,), np.uint8)
    out[..., :3] = np.clip(rgb, 0, 255); out[..., 3] = mask * 255
    return out


def build(path):
    recipe = json.load(open(path))
    name = recipe['name']
    out = os.path.join(ROOT, 'build', 'items', name)
    os.makedirs(out, exist_ok=True)
    L = load()
    result = {}
    for d in ('right', 'down', 'up'):
        lab, ink, br = maps(d)
        body = np.asarray(Image.open(BASE.format(d)).convert('RGBA'))
        masks = []
        for f in range(5):
            sl = slice(f * F, (f + 1) * F)
            masks.append(frame_mask(lab[:, sl], ink[:, sl], br[:, sl], L[d][f], recipe, d not in SIDE))
        m = np.hstack(masks)
        result[d] = m
        Image.fromarray((m * 255).astype(np.uint8)).save(os.path.join(out, f'{d}_mask.png'))
        Image.fromarray(paint(m, body, recipe)).save(os.path.join(out, f'{d}_overlay.png'))
        if d == 'right':
            lm_, lb_ = mirror(m), mirror(body)
            result['left'] = lm_
            Image.fromarray((lm_ * 255).astype(np.uint8)).save(os.path.join(out, 'left_mask.png'))
            Image.fromarray(paint(lm_, lb_, recipe)).save(os.path.join(out, 'left_overlay.png'))
    return result


if __name__ == '__main__':
    build(sys.argv[1])
    print('built', sys.argv[1])

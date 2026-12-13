"""Build a garment's overlay frames from its recipe and the body-part maps.

A recipe (items/<name>.json) says which body parts the garment covers and how its edges are cut.
Because the body maps label the part you can see at each pixel, anything in front of a covered
part (a fist on the hip, the far leg's foot) is simply not covered: no per-frame patches.

Recipe fields
  covers   body parts the cloth lies on (names from build/bodymap/parts.json)
  waist    {"above_briefs": px} also covers the belly up to this far above the top of the briefs
  cuffs    {"side": {"up": px, "bow": px}, "front": {...}}  the hem at each ankle: cut square
           across the shin, `up` px above the ankle landmark, curving `bow` px at the middle
  sleeves  {"at": 0-1, "bow": px}  sleeves end that far from shoulder to elbow, on a curved hem
  boot_top {"side": {"up": px, "bow": px}, "front": ...}  boots: each leg keeps only what's below a line
           `up` px above its ankle, square across the shin (level in front/back views)
  smooth   px: blur the outline (no toes showing through)
  sole     {"px": px, "shade": 0-1}: a darker band along the bottom edge
  carry_contours  true: draw the art's leg contours (a leg in front of the other, the line between the feet)
           through the cloth as outline (see leg_contours), so crossing legs stay readable
  hem      {"below_briefs_top": px, "bow": px, "level": 0-1}  a shirt or tunic's lower edge, curved; level flattens the hips' tilt
  seams    {"group": [parts], ...}  a soft fold where covered groups meet (a sleeve over the chest)
  collar   {"width": px, "depth": px, "raise": px, "shift": px, "band": px}  a curved neckline below the
           neck base, optionally with a darker band; values can differ for side and front views
  soften   how much the body's light is blurred before shading the cloth (default 3)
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
from bodymap import PARTS, F, BASE, BASE_BY_DIR, OUT as MAPS, mirror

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


def leg_contours(body, lab, briefs=None, min_px=120):
    """The art's own leg contour lines inside the figure: long drawn lines that branch off the outer outline,
    within the legs, such as the edge of a leg drawn in front of the other, or the line between the feet. Short
    floating marks (toes, creases, muscles) and the briefs' edges are left out."""
    a = body[..., 3] > 127
    ink = (body[..., :3].astype(int).sum(2) < 200) & a
    outer = ink & nd.binary_dilation(~a, iterations=10)         # the silhouette's own outline (it's 6-8 px thick)
    inner = ink & ~outer
    inner &= lab >= 30                                          # lines of the legs only (not a fist resting on one)
    if briefs is not None:
        inner &= ~nd.binary_dilation(briefs, iterations=16)       # the briefs' edges are not leg contours
    lb, n = nd.label(inner, structure=np.ones((3, 3)))
    if not n:
        return inner
    touch = nd.binary_dilation(outer, iterations=2)
    keep = [i + 1 for i, (z, t) in enumerate(zip(nd.sum(inner, lb, range(1, n + 1)), nd.maximum(touch, lb, range(1, n + 1))))
            if z >= min_px and t]
    return np.isin(lb, keep)


BAND = [None]


def frame_mask(lab, ink, briefs, fr, recipe, front_view, d=None):
    covers = [PARTS[n] for n in recipe['covers']]
    m = np.isin(lab, covers)
    view = 'front' if front_view else 'side'
    pick = lambda v: (v['back'] if d == 'up' and 'back' in v else v[view]) if isinstance(v, dict) else v   # per-view values
    col = recipe.get('collar')
    band_px = np.full((F, F), -1.0)                  # collar band: 0 at its top edge to 1 at its bottom, -1 outside
    if col:
        # a neckline: a smooth curve across the neck, below its base; everything above it is bare and the
        # neck below it is covered, so the edge follows the curve, not the art's neck line
        nx, ny = fr['torso'][0]
        hx, hy = fr['head'][1]                        # chin: which way the figure faces in side views
        yy, xx = np.mgrid[0:F, 0:F].astype(float)
        w = pick(col['width']); dpt = pick(col['depth'])
        cx = nx + (pick(col.get('shift', 0)) * np.sign(hx - nx) if not front_view else 0)
        dx = np.clip(np.abs(xx - cx) / w, 0, 1)
        line = ny - pick(col.get('raise', 0)) + dpt * (1 - dx ** 2)
        upper = np.isin(lab, [PARTS['chest'], PARTS['neck'], PARTS['head']])
        reach = np.abs(xx - cx) < w * col.get('reach', 1.8)   # past the scoop too, so the shoulders' edge is the body's
        flat = ny - pick(col.get('raise', 0)) + dpt * (1 - np.clip(np.abs(xx - cx) / w, 0, 1) ** 2)
        m |= upper & (yy >= flat) & reach & (yy > hy + 6)
        m &= ~((yy < line) & (dx < 1))
        m &= ~(np.isin(lab, [PARTS['head'], PARTS['neck']]) & ((yy < flat) | ~reach | (yy <= hy + 6)))
        if col.get('band'):
            inb = (yy >= line) & (yy < line + col['band']) & (dx < 1)
            band_px = np.where(inb, (yy - line) / col['band'], -1.0)
    sl_ = recipe.get('sleeves')
    if sl_:
        # sleeves end part-way down each upper arm, on a curved hem
        yy, xx = np.mgrid[0:F, 0:F].astype(float)
        for s in 'AB':
            sh, el = [np.array(p, float) for p in fr['a' + s][:2]]
            up = lab == PARTS[f'arm{s}_upper']
            if not up.any():
                continue
            ln = max(np.hypot(*(el - sh)), 1); u = (el - sh) / ln; v = np.array([-u[1], u[0]])
            along = (xx - sh[0]) * u[0] + (yy - sh[1]) * u[1]
            across = (xx - sh[0]) * v[0] + (yy - sh[1]) * v[1]
            k0 = ln * sl_['at']
            row = up & (np.abs(along - k0) < 2)
            mid = np.median(across[row]) if row.any() else 0.
            hw = max((across[row].max() - across[row].min()) / 2, 18) if row.any() else 30.
            curve = (sl_.get('bow', 6) + .1 * hw) * (1 - np.clip(((across - mid) / hw) ** 2, 0, 1))
            m &= ~(up & (along > k0 + curve))
        # close small notches where a sleeve's end meets the body
        ups = np.isin(lab, [PARTS['armA_upper'], PARTS['armB_upper']])
        m |= nd.binary_closing(m, iterations=5) & ups
    hem = recipe.get('hem')
    if hem and briefs.any():
        # the hem of a tunic or shirt: a curved line below the top of the briefs
        below = pick(hem['below_briefs_top'])
        ys, xs = np.where(briefs)
        cols = np.unique(xs); tops = np.array([ys[xs == c].min() for c in cols])
        lo_, hi_ = np.percentile(cols, [15, 85]); kp = (cols >= lo_) & (cols <= hi_)
        k_, b_ = np.polyfit(cols[kp], tops[kp], 1) if not front_view else (0.0, np.percentile(tops[kp], 10))
        yy, xx = np.mgrid[0:F, 0:F].astype(float)
        cx, hw = (cols.min() + cols.max()) / 2, max((cols.max() - cols.min()) / 2, 40)
        dip = hem.get('bow', 8) * (1 - np.clip(((xx - cx) / (hw * 1.2)) ** 2, 0, 1))
        # `level` (0-1) takes out that much of the hips' tilt, pivoting at the middle, so the hem hangs flatter
        lv = hem.get('level', 0.0)
        line = k_ * (1 - lv) * (xx - cx) + (k_ * cx + b_) + below + dip
        cut = np.isin(lab, [PARTS['belly'], PARTS['pelvis']] + [PARTS[f'leg{g}_{p}'] for g in 'AB' for p in ('thigh', 'shin', 'foot')])
        below_hem = (cut | (lab == 0)) & (yy > line)
        m &= ~below_hem
        # nothing of the garment but a sleeve belongs below the hem: re-applied at the end, after the edge cleanups
        hem_floor = (yy > line) & ~np.isin(lab, [PARTS['armA_upper'], PARTS['armB_upper']])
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
    if isinstance(br, dict):                            # per view: {"side": px, "front": px}
        br = br['front' if front_view else 'side']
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
    top = recipe.get('boot_top')
    if top:
        bt = top['front' if front_view else 'side']
        # boots: each leg keeps only what's below its own top line, square across the shin (level in front/back)
        yy, xx = np.mgrid[0:F, 0:F].astype(float)
        from bodymap import seg_dist
        dist = {g: np.minimum(seg_dist(xx, yy, *fr['l' + g][1:3]), seg_dist(xx, yy, *fr['l' + g][2:4])) for g in 'AB'}
        legpx = lab >= 30
        for leg, other in (('A', 'B'), ('B', 'A')):
            mine = legpx & (dist[leg] <= dist[other])
            m &= ~mine | ~hem_keep(fr, leg, bt['up'], -bt.get('bow', 6), front_view)
    sm = pick(recipe.get('smooth', 0))
    if sm:
        # a smooth outline (no toes): blur the shape and keep what stays solid, without growing past the body
        body_ = lab > 0
        m = (nd.gaussian_filter(m.astype(float), sm) > .5) & (m | nd.binary_dilation(m, iterations=2) & body_)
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
    # an arm left bare in front of the cloth keeps its own drawn outline: the cloth stops short of it
    arms = [PARTS[f'arm{s}_{p}'] for s in 'AB' for p in ('upper', 'fore', 'hand')]
    bare_arm = np.isin(lab, arms) & ~m
    if bare_arm.any() and recipe.get('respect_arm_lines', True):
        rim = nd.binary_dilation(bare_arm, iterations=4)
        # the cloth stops at the arm's drawn line, and covers the torso right up to it: only the line and the
        # arm itself stay bare (stopping a pixel short left a ragged strip of skin beside the line)
        line = rim & nd.binary_dilation(ink, iterations=1) & (ink | np.isin(lab, arms))
        # only a thin line along the arm's skin stays bare: a thick clump of drawn line (where an arm comes out
        # from behind the body) would otherwise show as a dark strip, so the cloth covers the rest of it
        # (only for drawn line belonging to an upper arm this garment covers: a sleeve)
        own_arm = np.isin(lab, [PARTS[f'arm{s_}_upper'] for s_ in 'AB' if PARTS[f'arm{s_}_upper'] in covers])
        skin_ = bare_arm & ~ink
        thick = line & own_arm & ~nd.binary_dilation(skin_, iterations=3)
        line &= ~thick
        m &= ~line
        m |= rim & ~line & np.isin(lab, covers) & ~np.isin(lab, arms) & nd.binary_dilation(m, iterations=3)
        m |= thick & ~nd.binary_dilation(lab == 0, iterations=2) & nd.binary_dilation(m, iterations=3)
        m = nd.binary_opening(m, iterations=1)
        # smooth the cloth's edge along the arm: a stair-stepped edge reads as ragged
        sm = nd.gaussian_filter(m.astype(float), 1.2) > .5
        m = np.where(rim, sm & ~line, m)
    # small islands of bare skin left between the cloth and an arm (where a sleeve ends against the body)
    # are covered, so the edge stays clean
    skin = (lab > 0) & ~m
    lb, n = nd.label(skin)
    if n:
        ring = nd.binary_dilation(m, iterations=2)
        for i, sl in enumerate(nd.find_objects(lb), 1):
            comp = lb[sl] == i
            if comp.sum() < 160:
                edge_ = nd.binary_dilation(comp, iterations=1) & ~comp
                if edge_.any() and ring[sl][edge_].mean() > .6:
                    m[sl] |= comp
    # and the same for a patch cut off from its arm by the arm's own outline: judge it by its border with
    # skin and cloth only (the outline around it doesn't count either way)
    skin = (lab > 0) & ~m & ~ink
    lb, n = nd.label(skin)
    if n:
        for i, sl in enumerate(nd.find_objects(lb), 1):
            comp = lb[sl] == i
            if comp.sum() < 160:
                edge_ = nd.binary_dilation(comp, iterations=1) & ~comp & ~ink[sl]
                touch = m[sl][edge_]
                mine = np.isin(lab[sl][comp], covers).mean() > .5     # only a part this garment covers
                if mine and touch.sum() >= 8 and touch.mean() > .6:
                    m[sl] |= comp
    BAND[0] = np.where(m, band_px, -1.0)
    if hem and briefs.any():
        # the edge cleanups above can add a few pixels back beside an arm: the hem stays where it was cut
        m &= ~hem_floor
        m = nd.binary_opening(m, iterations=3) | (m & ~nd.binary_dilation(hem_floor, iterations=6))   # no thin tails along it
    return m


def bicep(lab, fr, near, r=40, start=.3):
    """Side views: the near upper arm itself, a band around its shoulder-to-elbow line from `start` of the
    way down (so the shoulder cap and the pec beside it are left out)."""
    if not near:
        return np.zeros((F, F), bool)
    from bodymap import seg_dist
    sh, el = [np.array(p, float) for p in fr['a' + near][:2]]
    yy, xx = np.mgrid[0:F, 0:F].astype(float)
    ln = max(np.hypot(*(el - sh)), 1)
    along = ((xx - sh[0]) * (el - sh)[0] + (yy - sh[1]) * (el - sh)[1]) / ln ** 2
    return (lab == PARTS[f'arm{near}_upper']) & (seg_dist(xx, yy, sh, el) < r) & (along > start)


def layers(lab, near):
    """Which layer each pixel is on, back to front: 1 the far arm, 2 the body, 3 the near arm. Views without
    a near arm (front, back) are all one layer."""
    lay = np.full(lab.shape, 2, np.uint8)
    if near:
        far = 'B' if near == 'A' else 'A'
        for s_, v in ((far, 1), (near, 3)):
            lay[np.isin(lab, [PARTS[f'arm{s_}_{p}'] for p in ('upper', 'fore', 'hand')])] = v
    return lay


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


def paint(mask, body, recipe, lab=None, band=None, layer=None, joint=None, nearup=None, contours=None):
    """Flat cloth, lit by the body's own shading, with an ink outline. Painted as layers, back to front (far
    arm, body, near arm: see layers()): each layer's edge is drawn where it is in front of something, so the
    body's edge runs over the far arm, and the near arm's sleeve keeps its edge over the body."""
    col = np.array([int(recipe['colour'][i:i + 2], 16) for i in (1, 3, 5)], float)
    # light and shadow come from the body, but not its drawn lines (abs, the briefs' edge), which would
    # show through the cloth: lines are filled from the skin beside them, then softened
    lum = body[..., :3].astype(float).mean(2)
    rgb_ = body[..., :3].astype(int)
    lines = (rgb_.sum(2) < 260) & (body[..., 3] > 127)
    # the briefs are lighter than skin: borrow the skin's light there too, or their shape shows through
    lines |= (rgb_[..., 0] > 200) & (rgb_[..., 1] >= .85 * rgb_[..., 0]) & (rgb_[..., 2] >= .66 * rgb_[..., 0])
    if lines.any():
        # fill them smoothly from the surrounding skin (normalised blur), widening the reach until all are filled
        w = (~lines & (body[..., 3] > 127)).astype(float)
        fill = lum.copy(); todo = lines.copy()
        for sg in (4, 10, 24):
            num = nd.gaussian_filter(lum * w, sg); den = nd.gaussian_filter(w, sg)
            ok = todo & (den > 1e-3)
            fill[ok] = num[ok] / den[ok]; todo &= ~ok
        lum = np.where(lines, fill, lum)
    lum_fine = lum
    lum = nd.gaussian_filter(lum, recipe.get('soften', 3))
    ns = recipe.get('near_sleeve', {})
    if nearup is not None and (nearup & mask).any():
        # the near arm's sleeve keeps more of the muscle's light and shadow than the rest of the cloth,
        # so the bicep reads through it (blended in softly at the sleeve's edges)
        w_ = nd.gaussian_filter((nearup & mask).astype(float), 4)
        lum = lum * (1 - w_) + nd.gaussian_filter(lum_fine, ns.get('soften', 2.5)) * w_
    k = recipe.get('shade', .55)
    light = np.clip(lum / max(np.percentile(lum[mask], 70) if mask.any() else 1, 1), 0, 1.25)
    rgb = col * (1 - k + k * light)[..., None]
    ow = recipe.get('outline', 3)
    if layer is None:
        layer = np.full(mask.shape, 2, np.uint8)
    arm = np.isin(lab, [PARTS[f'arm{s_}_{p}'] for s_ in 'AB' for p in ('upper', 'fore', 'hand')]) if lab is not None \
        else np.zeros(mask.shape, bool)
    edge = np.zeros(mask.shape, bool); noline = np.zeros(mask.shape, bool); front_of = np.zeros(mask.shape, bool)
    for L in (1, 2, 3):
        P = mask & (layer == L)
        if not P.any():
            continue
        bare_front = ~mask & arm & (layer >= L)          # a bare arm on this layer or in front of it
        behind = (mask & (layer < L)) | (~mask & arm & (layer < L))   # cloth or a bare arm further back
        edge |= P & nd.binary_dilation(~mask | behind, iterations=ow)
        noline |= P & nd.binary_dilation(bare_front, iterations=7)
        front_of |= P & nd.binary_dilation(behind, iterations=ow)
    # beside a bare arm in front of the cloth: where the arm's own drawn outline runs along the cloth, that
    # line is the edge; where it doesn't (the art had no line there), draw a thin crisp one so the arm stays sharp
    lines_out = (body[..., :3].astype(int).sum(2) < 200) & ~mask & (body[..., 3] > 127)
    has_line = nd.binary_dilation(lines_out, iterations=2)
    beside = edge & noline & ~front_of
    thin = beside & ~nd.binary_erosion(mask, iterations=2) & ~has_line
    rgb[beside & ~thin] *= .8
    rgb[thin] = (24, 18, 18)
    edge &= ~beside
    # the near arm's sleeve over the body: a fold along its edge, except at the shoulder where it joins
    # (a hard line there reads as a seam cutting the shoulder off)
    near_over = mask & (layer == 3) & nd.binary_dilation(mask & (layer == 2), iterations=2)
    if joint is not None:
        near_over &= ~joint
    edge &= ~(mask & (layer == 3) & nd.binary_dilation(mask & (layer < 3), iterations=ow))
    fold = nd.gaussian_filter((near_over & nd.binary_erosion(mask, iterations=ow)).astype(float), 1.2)
    fold = np.clip(fold / max(fold.max(), 1e-6) * 1.6, 0, 1)
    ns_ = recipe.get('near_sleeve', {})
    rgb *= (1 - (1 - ns_.get('strength', .5)) * fold * mask)[..., None]
    # the far arm's cloth sits behind the body: a shade darker
    rgb[mask & (layer == 1)] *= recipe.get('far_shade', .85)
    rgb[edge] = (24, 18, 18)
    if band is not None and (band >= 0).any():
        cl = recipe.get('collar', {})
        inb = (band >= 0) & mask
        rgb[inb] *= cl.get('band_shade', .8)
        if cl.get('rib'):
            # a sewn neckband: a soft highlight just under its top edge and a thin dark line along its bottom edge
            hi = inb & (band > .2) & (band < .45)
            rgb[hi] *= cl['rib'].get('highlight', 1.22)
            lo = inb & (band >= 1 - cl['rib'].get('line', .22))
            rgb[lo] = rgb[lo] * .45 + np.array([24, 18, 18]) * .55
    seams = recipe.get('seams')
    if seams and lab is not None:
        # where two covered parts meet (a sleeve over the chest), draw the edge of the part in front
        groups = {name: [PARTS[n] for n in names] for name, names in seams.items()}
        gid = np.zeros(mask.shape, np.int16)
        for i, ids in enumerate(groups.values(), 1):
            gid[np.isin(lab, ids)] = i
        edge2 = np.zeros(mask.shape, bool)
        for sh in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            nb = np.roll(gid, sh, axis=(0, 1))
            edge2 |= (gid > 0) & (nb > 0) & (nb != gid)
        edge2 = nd.binary_dilation(edge2, iterations=1) & mask & nd.binary_erosion(mask, iterations=ow)
        # a soft fold, not an ink line: a darker shade of the cloth, feathered
        soft = nd.gaussian_filter(edge2.astype(float), recipe.get("seam_blur", 1.5))
        k_ = recipe.get('seam_strength', .22)
        rgb *= (1 - k_ * np.clip(soft / max(soft.max(), 1e-6), 0, 1))[..., None] * mask[..., None] + (~mask)[..., None]
    if nearup is not None and (nearup & mask).any() and ns.get('lines', .7) < 1:
        # and the bicep's own drawn lines, carried through as soft folds (like the thumbs on the gloves)
        ink_ = (body[..., :3].astype(int).sum(2) < 260) & (body[..., 3] > 127)
        inl = ink_ & nd.binary_erosion(nearup & mask, iterations=ow + 2)
        k2 = np.clip(nd.gaussian_filter(inl.astype(float), .8) * 2, 0, 1)
        rgb *= (1 - (1 - ns.get('lines', .7)) * k2)[..., None]
    if contours is not None and contours.any():
        # the art's own leg contours (a leg drawn in front of the other, the line between the feet) carried
        # through the cloth as outline, so crossing legs stay readable
        # drawn as an even line along the middle of the art's line (where legs touch, the art's line widens into a
        # dark shadow, which would read as a heavy bar)
        from skimage.morphology import skeletonize
        thin = nd.binary_dilation(skeletonize(contours), iterations=1)
        rgb[thin & nd.binary_erosion(mask, iterations=1)] = (24, 18, 18)
    if recipe.get('leg_seam') and lab is not None:
        # where one leg's garment meets the other's (a boot crossing in front of the other), an outline between them
        la = np.isin(lab, [PARTS['legA_thigh'], PARTS['legA_shin'], PARTS['legA_foot']])
        lb_ = np.isin(lab, [PARTS['legB_thigh'], PARTS['legB_shin'], PARTS['legB_foot']])
        # each leg's area smoothed first, so the line runs clean rather than along the body map's ragged edge
        sa = nd.gaussian_filter((la & mask).astype(float), 3); sb = nd.gaussian_filter((lb_ & mask).astype(float), 3)
        side = sa > sb
        seam_ = mask & (side ^ nd.binary_erosion(side, iterations=2)) & (sb > .15) & (sa > .15)
        seam_ = nd.binary_dilation(seam_, iterations=1) & nd.binary_erosion(mask, iterations=ow)
        rgb[seam_] = (24, 18, 18)
    sole = recipe.get('sole')
    if sole:
        # a darker sole along the bottom edge (where the boot meets the ground)
        below = np.zeros_like(mask); px = sole.get('px', 8)
        below[:-px] = mask[px:]
        so = mask & ~below & ~edge
        rgb[so] *= sole.get('shade', .55)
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
        body = np.asarray(Image.open(BASE_BY_DIR.get(d, BASE.format(d))).convert('RGBA'))
        masks, bands, lays, joints, nups, conts = [], [], [], [], [], []
        near = json.load(open(os.path.join(MAPS, 'parts.json'))).get('near', {}).get(d, [None] * 5)
        yy, xx = np.mgrid[0:F, 0:F]
        for f in range(5):
            sl = slice(f * F, (f + 1) * F)
            masks.append(frame_mask(lab[:, sl], ink[:, sl], br[:, sl], L[d][f], recipe, d not in SIDE, d))
            bands.append(BAND[0])
            lays.append(layers(lab[:, sl], near[f]))
            sh = L[d][f]['a' + near[f]][0] if near[f] else (-999, -999)
            joints.append(np.hypot(xx - sh[0], yy - sh[1]) < recipe.get('joint_px', 60))
            nups.append(bicep(lab[:, sl], L[d][f], near[f]))
            conts.append(leg_contours(body[:, sl], lab[:, sl], br[:, sl]) if recipe.get('carry_contours')
                         else np.zeros((F, F), bool))
        m = np.hstack(masks); bd = np.hstack(bands); ly = np.hstack(lays); jt = np.hstack(joints); nu = np.hstack(nups); ct = np.hstack(conts)
        result[d] = m
        Image.fromarray((m * 255).astype(np.uint8)).save(os.path.join(out, f'{d}_mask.png'))
        Image.fromarray(paint(m, body, recipe, lab, bd, ly, jt, nu, ct)).save(os.path.join(out, f'{d}_overlay.png'))
        if d == 'right':
            lm_, lb_ = mirror(m), mirror(body)
            result['left'] = lm_
            Image.fromarray((lm_ * 255).astype(np.uint8)).save(os.path.join(out, 'left_mask.png'))
            Image.fromarray(paint(lm_, lb_, recipe, mirror(lab), mirror(bd), mirror(ly), mirror(jt), mirror(nu), mirror(ct))).save(os.path.join(out, 'left_overlay.png'))
    return result


if __name__ == '__main__':
    build(sys.argv[1])
    print('built', sys.argv[1])

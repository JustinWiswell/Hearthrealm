"""Walk V2 (side view): new walk 3 = walk 1's lower body (briefs and legs) + walk 3's upper body (torso, head, arms).
Both new frames get legs drawn by Gemini from our pose guides (art/walk_v2/gemini/), joined under our upper body:
walk 3's far leg reaches forward (behind, darker) while the near leg trails in front; walk 4's far leg stands
while the near leg passes in front of it.
Walks 1, 2 and idle unchanged.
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
LABELS = os.path.join(ROOT, 'art/walk_v2/v1_right_labels.png')   # labels of the V1 frames (HR_WALK_V1=1 tools/bodymap.py)
OUT = os.path.join(ROOT, 'art/walk_v2')


def new_walk3(sheet, labels, with_legs=True):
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
    if not with_legs:                                  # no hips from walk 3 (its labels count part of its old leg as hip)
        trunk3 = np.isin(l3, [PARTS[k] for k in ('head', 'neck', 'chest', 'belly')]) & above
    out = np.zeros_like(w1)
    if not with_legs:                                  # the upper body only, with walk 1's briefs
        lower = pelvis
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


def seg_t_d(xx, yy, p0, p1):
    p0, p1 = np.array(p0, float), np.array(p1, float); d = p1 - p0; L2 = max((d ** 2).sum(), 1e-6)
    t = ((xx - p0[0]) * d[0] + (yy - p0[1]) * d[1]) / L2
    tc = np.clip(t, 0, 1)
    dist = np.hypot(xx - (p0[0] + tc * d[0]), yy - (p0[1] + tc * d[1]))
    return t, dist


def bring_forward(img, lab, top_ids, bottom_ids, segs, ink_rgb=(38, 24, 18), line=4):
    """Where leg `top` passes behind leg `bottom`, put it in front: along each of its segments (p0, p1), the
    hidden part is estimated as a tapered shape sized from its visible part; inside it, the bottom leg's
    outline is erased (filled from the skin around it) and the top leg's outline is drawn across.
    Returns the new image and the area now belonging to the top leg."""
    import cv2
    import scipy.ndimage as nd
    out = img.copy()
    yy, xx = np.mgrid[0:F, 0:F].astype(float)
    top = np.isin(lab, top_ids); bottom = np.isin(lab, bottom_ids)
    ink = img[..., :3].astype(int).sum(2) < 200
    region = np.zeros((F, F), bool)
    for p0, p1 in segs:
        t, dist = seg_t_d(xx, yy, p0, p1)
        # the segment's half-width along its length, from the visible part (its outer edge)
        edge = top & ~nd.binary_erosion(top, iterations=2) & (t >= 0) & (t <= 1)
        bins = np.linspace(0, 1, 7); w = []
        for a, b in zip(bins, bins[1:]):
            m = edge & (t >= a) & (t < b)
            w.append(np.percentile(dist[m], 85) if m.sum() > 20 else np.nan)
        w = np.array(w); ok = ~np.isnan(w)
        if not ok.any():
            continue
        w = np.interp(np.arange(len(w)), np.where(ok)[0], w[ok])
        wt = np.interp(np.clip(t, 0, 1), (bins[:-1] + bins[1:]) / 2, w)
        shape = (dist <= wt) & (t >= -.05) & (t <= 1.05)
        region |= shape & bottom
    if not region.any():
        return out, region
    # erase the bottom leg's outline inside the region (and a little around it), filled from the skin nearby
    erase = (nd.binary_dilation(region, iterations=2) & ink & bottom)
    rgb = np.ascontiguousarray(out[..., :3])
    rgb = cv2.inpaint(rgb, erase.astype(np.uint8) * 255, 5, cv2.INPAINT_TELEA)
    out[..., :3] = rgb
    # the top leg's outline across the bottom leg: the region's edge where it lies on the bottom leg
    owned = region | top
    rim = owned & ~nd.binary_erosion(owned, iterations=line) & nd.binary_dilation(region, iterations=line) & bottom
    rim &= ~nd.binary_dilation(~(img[..., 3] > 127), iterations=1)       # not on the silhouette itself
    soft = nd.gaussian_filter(rim.astype(float), .7)
    k = np.clip(soft * 1.6, 0, 1)[..., None]
    out[..., :3] = (out[..., :3] * (1 - k) + np.array(ink_rgb) * k).astype(np.uint8)
    return out, region


def redraw_line(img, erase, keep_below, curve, ink_rgb=(38, 24, 18), width=4):
    """Erase the drawn line inside the box `erase` ((x0,y0),(x1,y1)), filling from the skin around it, then draw
    a new line along the cubic curve through 4 control points."""
    import cv2
    out = img.copy()
    (x0, y0), (x1, y1) = erase
    import scipy.ndimage as nd
    # the line and its soft edge (darker than the skin around it)
    lum = img[..., :3].astype(int).sum(2)
    ink = (lum < 330) & (img[..., 3] > 127)
    box = np.zeros((F, F), bool); box[y0:min(y1, keep_below), x0:x1] = True
    core = (lum < 200) & (img[..., 3] > 127) & box        # the line itself
    hole = (nd.binary_dilation(core, iterations=3) | (ink & box)) & box   # with its highlight and soft edge
    rgb = np.ascontiguousarray(out[..., :3])
    out[..., :3] = cv2.inpaint(rgb, (hole * 255).astype(np.uint8), 7, cv2.INPAINT_TELEA)
    p = np.array(curve, float); t = np.linspace(0, 1, 60)[:, None]
    pts = ((1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t ** 2 * p[2] + t ** 3 * p[3])
    layer = np.zeros((F * 4, F * 4), np.uint8)      # drawn at 4x and reduced, for a smooth edge
    q = np.round(pts * 4).astype(np.int32)
    for i in range(len(q) - 1):                      # tapered at the top end, like the art's own lines
        w = max(1, int(round(width * 4 * min(1, .35 + 1.3 * i / len(q)))))
        cv2.line(layer, tuple(map(int, q[i])), tuple(map(int, q[i + 1])), 255, w, cv2.LINE_AA)
    k = cv2.resize(layer, (F, F), interpolation=cv2.INTER_AREA).astype(float)[..., None] / 255
    k *= (img[..., 3:4] > 127)
    out[..., :3] = (out[..., :3] * (1 - k) + np.array(ink_rgb) * k).astype(np.uint8)
    return out


GEMINI_W4 = os.path.join(ROOT, 'art/walk_v2/gemini/3_gemini_walk4.jpg')
GEMINI_W3 = os.path.join(ROOT, 'art/walk_v2/gemini/6_gemini_walk3.jpg')


def gemini_legs(path, ref, fit=None):
    """The figure from a Gemini image on magenta, keyed out and scaled/placed so its head top and feet match `ref`."""
    import cv2
    g = np.asarray(Image.open(path).convert('RGB')).astype(float)
    d = np.sqrt(((g - (255, 0, 255)) ** 2).sum(2))
    alpha = np.clip((d - 90) / 60, 0, 1)                    # soft key: jpeg edges blend into magenta
    # take the magenta tint out of the edge pixels
    rgb = (g - (1 - alpha[..., None]) * np.array([255, 0, 255])) / np.maximum(alpha[..., None], 1e-3)
    rgb = np.clip(rgb, 0, 255)
    ys, xs = np.where(alpha > .5)
    ra = (fit if fit is not None else ref)[..., 3] > 127; rys, rxs = np.where(ra)   # scaled to a full figure
    k = (rys.max() - rys.min()) / (ys.max() - ys.min())
    M = np.array([[k, 0, rxs.min() - xs.min() * k], [0, k, rys.min() - ys.min() * k]])
    rgba = np.dstack([rgb, alpha * 255]).astype(np.float32)
    out = cv2.warpAffine(rgba, M, (F, F), flags=cv2.INTER_AREA, borderValue=(0, 0, 0, 0))
    out[..., 3] = np.where(out[..., 3] > 140, 255, 0)      # hard edges, like the base art
    out = np.clip(out, 0, 255).astype(np.uint8)
    # then line the hips up: shift so the front of Gemini's briefs sits on the front of ref's briefs
    def briefs(img):
        import scipy.ndimage as nd
        gi = img[..., :3].astype(int)
        c = (img[..., 3] > 127) & (gi[..., 0] > 205) & (gi[..., 1] > 185) & (gi[..., 2] > 160) & (np.abs(gi[..., 0] - gi[..., 1]) < 45)
        lb, n = nd.label(c); z = nd.sum(c, lb, range(1, n + 1)); big = lb == (np.argmax(z) + 1)
        return np.array(nd.center_of_mass(big))[::-1]
    dx, dy = np.round(briefs(ref) - briefs(out)).astype(int)
    out = np.roll(out, (dy, dx), axis=(0, 1))
    print('gemini: scale %.4f, then shifted %+d,%+d to line up the briefs' % (k, dx, dy))
    return out, M


def with_gemini_legs(w2, l2, path, name, upper=None, skin_ref=None, fit=None, trim_hips=True):
    """Frame `w2` (labels `l2`) with its legs replaced by the legs of a Gemini drawing on magenta: lined up by the
    briefs, only the legs taken (Gemini's own briefs and hips stay out), skin tone matched, the join inked."""
    import scipy.ndimage as nd
    gem, _ = gemini_legs(path, w2, fit)
    legs2 = np.isin(l2, [v for k, v in PARTS.items() if k.startswith('leg')])
    if upper is None:
        upper = (w2[..., 3] > 127) & ~legs2
    skin_src, skin_mask = skin_ref if skin_ref is not None else (w2, legs2)
    # Gemini's legs: below the top of walk 2's briefs, wherever walk 2's upper body isn't
    pel = l2 == PARTS['pelvis']
    waist = np.where(pel.any(1))[0].min() + 20
    yy = np.mgrid[0:F, 0:F][0]
    # Gemini's own briefs (and the skin and outline just around them) stay out: only its legs are used
    gi = gem[..., :3].astype(int)
    cream = (gem[..., 3] > 127) & (gi[..., 0] > 205) & (gi[..., 1] > 185) & (gi[..., 2] > 160) & (np.abs(gi[..., 0] - gi[..., 1]) < 45)
    cream = nd.binary_opening(cream, iterations=2)
    lbc, nc = nd.label(cream)
    if nc:
        sizes = nd.sum(cream, lbc, range(1, nc + 1))
        pieces = np.isin(lbc, [i + 1 for i, z in enumerate(sizes) if z >= 20])   # front and back of the briefs
        cream = nd.binary_fill_holes(nd.binary_dilation(pieces, iterations=10))
    # around the briefs, walk 2's own pixels (its briefs and buttock stay whole); Gemini's legs start below
    upper |= (w2[..., 3] > 127) & cream & ~legs2
    # where our frame has nothing in that margin (its legs were taken out), Gemini's thigh tops fill it
    core = nd.binary_dilation(pieces, iterations=2) if nc else np.zeros_like(cream)
    raw_cream = (gem[..., 3] > 127) & (gi[..., 0] > 205) & (gi[..., 1] > 185) & (gi[..., 2] > 160) & (np.abs(gi[..., 0] - gi[..., 1]) < 45)
    core |= nd.binary_dilation(raw_cream, iterations=2)          # every bit of Gemini's briefs, however small
    lower = (gem[..., 3] > 127) & ~upper & (yy > waist) & ~(cream & ((w2[..., 3] > 127) | core))
    # near the briefs, walk 2's silhouette is the edge: Gemini's hips sit a little further back
    if trim_hips:                                  # (only where our frame still has its own hips to give the edge)
        lower &= ~((yy < waist + 95) & ~nd.binary_dilation(w2[..., 3] > 127, iterations=2))
    lower = nd.binary_opening(lower, iterations=2) | (lower & (yy > waist + 140))   # no thin spikes at the join
    lbl, nl = nd.label(lower)                      # and no loose scraps
    if nl:
        sizes = nd.sum(lower, lbl, range(1, nl + 1))
        # only pieces of leg that reach down to the feet (no stray lines from the rest of Gemini's drawing)
        lower = np.isin(lbl, [i + 1 for i, z in enumerate(sizes) if z >= 150 and (lbl[900:] == i + 1).any()])
    # skin tone: match Gemini's leg colour to walk 2's legs
    ref_px = skin_src[skin_mask & (skin_src[..., :3].astype(int).sum(2) > 300)][:, :3].astype(float)
    src_px = gem[lower & (gem[..., :3].astype(int).sum(2) > 300)][:, :3].astype(float)
    # matched on the lighter skin (75th percentile): the far leg is darker on purpose, and must stay so
    gain = np.percentile(ref_px, 75, axis=0) / np.maximum(np.percentile(src_px, 75, axis=0), 1)
    gem = gem.copy(); gem[..., :3] = np.clip(gem[..., :3] * gain, 0, 255).astype(np.uint8)
    out = np.zeros_like(w2)
    out[lower] = gem[lower]
    out[upper] = w2[upper]
    # gaps where the two meet: filled with outline colour
    a = out[..., 3] > 127
    band = np.abs(yy - waist) < 80
    closed = nd.binary_closing(a, iterations=3) & band & ~a
    out[closed] = (38, 24, 18, 255)
    # small enclosed holes left at the join (where only Gemini's briefs were): filled from the colours around them
    import cv2
    a = out[..., 3] > 127
    holes = nd.binary_fill_holes(a) & ~a
    lbh, nh = nd.label(holes)
    fill = np.zeros_like(a)
    for i in range(1, nh + 1):
        h = lbh == i
        if h.sum() < 3000:
            fill |= h
    if fill.any():
        # pinholes along an outline take the outline's colour; a bigger pocket takes the skin beside it
        oi = out[..., :3].astype(int)
        skin = a & (oi.sum(2) > 300) & ~((oi[..., 0] > 205) & (oi[..., 1] > 185) & (oi[..., 2] > 160))
        for i in range(1, nh + 1):
            h = (lbh == i) & fill
            if not h.any():
                continue
            ring = nd.binary_dilation(h, iterations=8) & ~h
            if h.sum() < 40 or not (ring & skin).any():
                out[h] = (38, 24, 18, 255)
            else:
                out[h, :3] = np.median(out[ring & skin][:, :3], 0).astype(np.uint8); out[h, 3] = 255
    print(name + ': skin gain', np.round(gain, 3), ' holes filled', int(fill.sum()), 'px')
    return out


def new_walk4(sheet, labels):
    return with_gemini_legs(sheet[:, F:2 * F], labels[:, F:2 * F], GEMINI_W4, 'walk 4')


def walk3_gemini(sheet, labels):
    """Walk 3: old walk 3's torso, head and arms above the waistband; Gemini's briefs and legs below it (they were
    drawn together, so the leg openings and crotch match). The join is the top of walk 1's briefs, which Gemini's
    briefs line up with."""
    import scipy.ndimage as nd
    w1, l1 = sheet[:, 0:F], labels[:, 0:F]
    w3, l3 = sheet[:, 2 * F:3 * F], labels[:, 2 * F:3 * F]
    gem, _ = gemini_legs(GEMINI_W3, w1, w1)
    yy = np.mgrid[0:F, 0:F][0]
    lower1 = np.isin(l1, [v for k, v in PARTS.items() if k.startswith('leg')] + [PARTS['pelvis']])
    cols = np.where(lower1.any(0))[0]
    top = np.interp(np.arange(F), cols, np.argmax(lower1, 0)[cols].astype(float))
    above = yy < top[None, :]
    arm = lambda s_: np.isin(l3, [PARTS[f'arm{s_}_{p}'] for p in ('upper', 'fore', 'hand')])
    far, near = arm('A'), arm('B')
    trunk3 = np.isin(l3, [PARTS[k] for k in ('head', 'neck', 'chest', 'belly')]) & above
    # walk 3's labels call a strip at the back of the torso "hip": it is torso, so it comes too, but only within
    # the torso's width (in front of that, "hip" pixels are scraps of walk 3's old leg)
    tor = np.isin(l3, [PARTS[k] for k in ('chest', 'belly')])
    front = np.array([np.where(r)[0].max() if r.any() else -1 for r in tor])
    front = np.maximum.accumulate(front)                 # below the belly: as far forward as the torso went above
    xx = np.mgrid[0:F, 0:F][1]
    trunk3 |= (l3 == PARTS['pelvis']) & above & (xx <= front[:, None] + 4)
    lower = (gem[..., 3] > 127) & ~above
    lbl, nl = nd.label(lower)                         # the body below the waist: drop loose bits of Gemini's arms
    if nl:
        z = nd.sum(lower, lbl, range(1, nl + 1))
        lower = lbl == (np.argmax(z) + 1)
    # skin tone matched on the lighter skin (the far leg stays darker)
    legs1 = np.isin(l1, [v for k, v in PARTS.items() if k.startswith('leg')])
    gi = gem[..., :3].astype(int)
    cream = (gi[..., 0] > 205) & (gi[..., 1] > 185) & (gi[..., 2] > 160)
    ref_px = w1[legs1 & (w1[..., :3].astype(int).sum(2) > 300)][:, :3].astype(float)
    src_px = gem[lower & ~cream & (gi.sum(2) > 300)][:, :3].astype(float)
    gain = np.percentile(ref_px, 75, axis=0) / np.maximum(np.percentile(src_px, 75, axis=0), 1)
    gem = gem.copy(); gem[..., :3] = np.clip(gem[..., :3] * gain, 0, 255).astype(np.uint8)
    out = np.zeros_like(w1)
    for layer, src in ((far, w3), (trunk3, w3), (lower, gem), (near, w3)):
        out[layer] = src[layer]
    # the waist join: gaps closed with outline colour, pinholes filled
    a = out[..., 3] > 127
    band = np.abs(yy - top[None, :]) < 25
    out[nd.binary_closing(a, iterations=3) & band & ~a] = (38, 24, 18, 255)
    a = out[..., 3] > 127
    holes = nd.binary_fill_holes(a) & ~a
    lbh, nh = nd.label(holes)
    for i in range(1, nh + 1):
        h = lbh == i
        if h.sum() < 60:
            out[h] = (38, 24, 18, 255)
    print('walk 3: skin gain', np.round(gain, 3))
    return out


def main():
    sheet = np.asarray(Image.open(V1).convert('RGBA'))
    labels = np.asarray(Image.open(LABELS))
    frames = [sheet[:, f * F:(f + 1) * F] for f in range(5)]
    from bodymap import load
    lm = load()['right']
    legA = [v for k, v in PARTS.items() if k.startswith('legA')]
    legB = [v for k, v in PARTS.items() if k.startswith('legB')]
    # walk 3: walk 1's legs, with the trailing leg (A) now in front of the forward leg (B) at the thighs
    w3 = new_walk3(sheet, labels)
    # the line between the thighs runs from the crotch (452,578) to where the legs part (503,655). In walk 1 it
    # carries on into the forward thigh's lower edge, so that thigh reads as in front. Redrawn so it arrives along
    # the trailing thigh's front edge (heading down-left from the parting), the trailing thigh is in front.
    # Gemini's legs (the far leg forward, behind and darker; the near leg trailing, in front) under walk 3's
    # upper body with walk 1's briefs; walk 1's legs come out
    frames[2] = walk3_gemini(sheet, labels)
    frames[2] = np.roll(frames[2], -3, axis=0); frames[2][-3:] = 0        # feet on the ground line (989)
    # pinholes where the back arm's outline meets walk 1's briefs: outline colour. (The bigger gap between the
    # back arm and the back is real background, as in the old frame, and stays.)
    import scipy.ndimage as nd
    a = frames[2][..., 3] > 127
    lbh, nh = nd.label(nd.binary_fill_holes(a) & ~a)
    for i in range(1, nh + 1):
        h = lbh == i
        if h.sum() < 200:
            frames[2][h] = (38, 24, 18, 255)
    # walk 4: walk 2's legs, with the lifted leg (A) now passing in front of the standing leg (B)
    l2 = labels[:, F:2 * F]
    hip, knee, ankle, toe = lm[1]['lA']
    frames[3] = new_walk4(sheet, labels)
    # Gemini put the standing foot ~35 px further forward than the plan; shifting the whole frame back 26 px
    # splits that between a little foot slip and a little body shift (about 7 px each at game size)
    frames[3] = np.roll(frames[3], -26, axis=1); frames[3][:, -26:] = 0
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(np.hstack(frames)).save(os.path.join(OUT, 'base_right_5x1_1024.png'))
    print('wrote', os.path.join(OUT, 'base_right_5x1_1024.png'))


if __name__ == '__main__':
    main()

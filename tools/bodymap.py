"""Body-part maps for the 1024 paper-doll master.

Every pixel of every body frame gets the label of the body part you can SEE there.
Because a label is the visible part, occlusion is built in: a hand swinging in front
of the hips is labelled 'hand', so a garment that covers the hips leaves it alone.

How a frame is labelled
  1. Each body part is a line segment between two joint landmarks (docs/walk_cycle.md)
     with a thickness. A pixel first goes to the part whose segment is nearest,
     measured from the segment's edge, with parts in front winning close calls.
  2. The art's own ink lines split the body into regions. A region that is mostly
     one limb (or the trunk) is given to that limb whole, so boundaries follow the
     drawn outlines instead of straight-line guesses.
  3. Ink pixels take the label of the skin around them.
  4. The cream briefs are found by colour and always count as pelvis.

Output (build/bodymap/): <dir>_labels.png (label ids, 5 frames side by side),
<dir>_ink.png, <dir>_briefs.png, and <dir>_preview.png for checking by eye.
Left is the mirror of right.

Run: python3 -I tools/bodymap.py
"""
import os, sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage.graph import MCP_Geometric

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from landmarks import load, FRAMES

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'art', 'gear_kit', 'base_1024', 'base_{}_5x1_1024.png')
# the side view uses walk V2 (tools/walk_v2.py); front and back are still V1
BASE_BY_DIR = {'right': os.path.join(ROOT, 'art', 'walk_v2', 'base_right_5x1_1024.png')}
if os.environ.get('HR_WALK_V1'):                  # label the V1 art instead (tools/walk_v2.py builds from those labels)
    BASE_BY_DIR = {}
OUT = os.path.join(ROOT, 'build', 'bodymap')
F = 1024

# label ids: the trunk, then each limb as upper / lower / end
PARTS = {
    'head': 1, 'neck': 2, 'chest': 3, 'belly': 4, 'pelvis': 5,
    'armA_upper': 10, 'armA_fore': 11, 'armA_hand': 12,
    'armB_upper': 20, 'armB_fore': 21, 'armB_hand': 22,
    'legA_thigh': 30, 'legA_shin': 31, 'legA_foot': 32,
    'legB_thigh': 40, 'legB_shin': 41, 'legB_foot': 42,
}
NAMES = {v: k for k, v in PARTS.items()}
GROUP = lambda lab: lab // 10 if lab >= 10 else 0   # 0 trunk/head, 1 armA, 2 armB, 3 legA, 4 legB

# Which arm is nearer the viewer, per frame (walk 1-4, idle). Side views: the near arm's shoulder and
# upper arm are drawn over the trunk; the far arm sits behind the body, its upper arm seen only where
# it sticks out past the back or chest. Arm A (the arm toward the back of the body) is near in walk 1,
# walk 2, walk 4 and idle; in walk 3 arm B, swinging forward, crosses the chest (walk V2).
# Front/back views have no overlap worth ranking.
NEAR = {'right': ['A', 'A', 'B', 'A', 'A'], 'left': ['A', 'A', 'B', 'A', 'A'],
        'down': [None] * 5, 'up': [None] * 5}
FAR_SEED_GAP = 100   # far upper-arm seeds only where they stick out this far from the trunk's axis
SIDE = {'right', 'left'}

COLOURS = {0: (0, 0, 0, 0), 1: (230, 200, 60), 2: (200, 170, 40), 3: (90, 160, 230), 4: (60, 120, 200), 5: (40, 70, 170),
           10: (230, 70, 70), 11: (200, 40, 40), 12: (140, 20, 20), 20: (250, 150, 60), 21: (230, 110, 30), 22: (170, 70, 10),
           30: (80, 200, 90), 31: (40, 160, 60), 32: (20, 110, 40), 40: (190, 110, 230), 41: (150, 70, 200), 42: (100, 40, 150)}


def segments(fr):
    """(label, p0, p1, radius) for one frame's landmarks."""
    h, t = fr['head'], fr['torso']
    neck, hips = np.array(t[0], float), np.array(t[1], float)
    ax = hips - neck
    seg = [(PARTS['head'], h[0], h[1], 80), (PARTS['neck'], h[1], tuple(neck), 45),
           (PARTS['chest'], tuple(neck), tuple(neck + ax * .55), 120),
           (PARTS['belly'], tuple(neck + ax * .55), tuple(neck + ax * .85), 115),
           (PARTS['pelvis'], tuple(neck + ax * .85), tuple(neck + ax * 1.15), 110)]
    for s in 'AB':
        pts = [np.array(p, float) for p in fr['a' + s]]
        sh, el, wr = pts[:3]
        hand = pts[3] if len(pts) > 3 else wr + (wr - el) * .5     # the knuckles, where they were placed
        seg += [(PARTS[f'arm{s}_upper'], tuple(sh), tuple(el), 50), (PARTS[f'arm{s}_fore'], tuple(el), tuple(wr), 42),
                (PARTS[f'arm{s}_hand'], tuple(wr), tuple(hand), 48)]
        hp, kn, an, to = fr['l' + s]
        seg += [(PARTS[f'leg{s}_thigh'], hp, kn, 68), (PARTS[f'leg{s}_shin'], kn, an, 52), (PARTS[f'leg{s}_foot'], an, to, 42)]
    return seg


def seg_dist(xx, yy, p0, p1):
    p0, p1 = np.array(p0, float), np.array(p1, float)
    d = p1 - p0; L = max((d ** 2).sum(), 1e-6)
    t = np.clip(((xx - p0[0]) * d[0] + (yy - p0[1]) * d[1]) / L, 0, 1)
    return np.hypot(xx - (p0[0] + t * d[0]), yy - (p0[1] + t * d[1]))


INK_COST = 60.0      # crossing one drawn line costs as much as walking 60 px of skin
FIST_LIMIT = False   # the kit fists are too rough; placed knuckle points do this job now
FIST_REGIONS = False   # tried: landmarks are too rough to find fists by region; kept off
KIT = os.path.join(ROOT, 'art', 'gear_kit', 'masks', '{}_{}_5x1_mask.png')


def kit_masks(d):
    """The gear kit's hand-made part silhouettes (256 grid), scaled to 1024. Used only as seeds."""
    out = {}
    for name in ('gloves', 'bracerA', 'bracerB', 'shoulders', 'head', 'boots', 'legs'):
        im = Image.open(KIT.format(name, d)).split()[3].resize((5 * F, F), Image.NEAREST)
        out[name] = np.asarray(im) > 127
    return out


def seed_masks(fr, a, ink, briefs, kit, near=None):
    """Per part, pixels we are sure belong to it: points along its landmark line, plus the inside of
    the kit's matching silhouette. The geodesic growth fills in everything else."""
    yy, xx = np.mgrid[0:F, 0:F]
    seeds = {}
    for L, p0, p1, r in segments(fr):
        name = NAMES[L]
        lo = .3 if '_thigh' in name else .45 if '_upper' in name else .2 if name == 'chest' else 0.
        p0, p1 = np.array(p0, float), np.array(p1, float)
        m = np.zeros((F, F), bool)
        hi = (1. if len(fr['a' + name[3]]) > 3 else .5) if name.endswith('_hand') else 1.   # a guessed tip can overshoot the fist
        for t in np.linspace(lo, hi, int(np.hypot(*(p1 - p0)) / 2) + 2):
            x, y = (p0 + (p1 - p0) * t).round().astype(int)
            if 0 <= x < F and 0 <= y < F:
                m[y, x] = True
        if name in ('chest', 'belly'):                # the trunk is wide: seed a band across it
            m = nd.binary_dilation(m, iterations=30)
        if name == 'head':                            # so is the head: seed the whole face
            m = nd.binary_dilation(m, iterations=40)
        seeds[L] = m
    inner = lambda m: nd.binary_erosion(m, iterations=14)
    # split two-sided kit masks between A and B by which landmark is nearer
    def side(m, ka, kb):
        da = np.hypot(xx - ka[0], yy - ka[1]); db = np.hypot(xx - kb[0], yy - kb[1])
        return m & (da <= db), m & (db < da)
    gA, gB = side(nd.binary_erosion(kit['gloves'], iterations=24), fr['aA'][2], fr['aB'][2])   # the kit's fists spill past the drawn ones: use only their core
    sA, sB = side(inner(kit['shoulders']), fr['aA'][0], fr['aB'][0])
    bA, bB = side(inner(kit['boots']), fr['lA'][2], fr['lB'][2])
    seeds[PARTS['armA_hand']] |= gA; seeds[PARTS['armB_hand']] |= gB
    if near:
        far = 'B' if near == 'A' else 'A'
        seeds[PARTS[f'arm{near}_upper']] |= sA if near == 'A' else sB
        # the far upper arm is behind the trunk: seed it only where it sticks out past the body
        axis = seg_dist(xx, yy, *fr['torso'])
        seeds[PARTS[f'arm{far}_upper']] &= axis > FAR_SEED_GAP
    else:
        seeds[PARTS['armA_upper']] |= sA
        seeds[PARTS['armB_upper']] |= sB
    seeds[PARTS['armA_fore']] |= inner(kit['bracerA']) & ~gA; seeds[PARTS['armB_fore']] |= inner(kit['bracerB']) & ~gB
    seeds[PARTS['head']] |= inner(kit['head'])
    seeds[PARTS['legA_shin']] |= bA; seeds[PARTS['legB_shin']] |= bB
    seeds[PARTS['pelvis']] |= nd.binary_erosion(briefs, iterations=6)
    # the legs below the briefs: split between A and B by which leg's landmark line is nearer
    legs = inner(kit['legs']) & ~nd.binary_dilation(briefs, iterations=25) & ~kit['boots']
    dA = np.minimum.reduce([seg_dist(xx, yy, *fr['lA'][i:i + 2]) for i in range(2)])
    dB = np.minimum.reduce([seg_dist(xx, yy, *fr['lB'][i:i + 2]) for i in range(2)])
    for s_, m in (('A', legs & (dA <= dB)), ('B', legs & (dB < dA))):
        kn = np.array(fr['l' + s_][1])
        above = yy < kn[1]
        seeds[PARTS[f'leg{s_}_thigh']] |= m & above
        seeds[PARTS[f'leg{s_}_shin']] |= m & ~above
    # a pixel claimed by two parts is a seed of neither; trunk seeds give way to limbs
    limbs = np.zeros((F, F), bool)
    for L, m in seeds.items():
        if L >= 10:
            limbs |= nd.binary_dilation(m, iterations=10)
    # nor may trunk seeds sit on an arm drawn across the body: keep them out of each arm's reach
    for s_ in 'AB':
        if near and s_ != near:
            continue                                  # the far arm is behind the trunk
        pts = [np.array(p, float) for p in fr['a' + s_]]
        for i, ((p0, p1), r) in enumerate(zip(zip(pts, pts[1:]), (50, 42, 48))):
            # side views: the near upper arm lies across the trunk, so keep trunk seeds out of its whole reach
            grow = r * 1.3 if (near and i == 0) else r + 6
            limbs |= seg_dist(xx, yy, p0, p1) < grow
    for L in (PARTS['chest'], PARTS['belly'], PARTS['neck']):
        seeds[L] &= ~limbs
    count = sum(m.astype(np.uint8) for m in seeds.values())
    return {L: m & a & ~ink & (count == 1) for L, m in seeds.items()}


def label_frame(rgba, fr, near, kit):
    a = rgba[..., 3] > 127
    rgb = rgba[..., :3].astype(int)
    ink = a & (rgb.sum(2) < 200)
    r_, g_, b_ = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    briefs = a & (r_ > 200) & (g_ > 175) & (g_ >= .85 * r_) & (b_ >= .66 * r_)   # cream; skin highlights are oranger
    hy = fr['torso'][1][1]                            # skin highlights elsewhere share the briefs' cream
    briefs[:max(hy - 110, 0)] = False; briefs[hy + 110:] = False
    lb, nb = nd.label(nd.binary_closing(briefs, iterations=2))   # the briefs are one big patch, highlights are small
    if nb:
        big = [i + 1 for i, v in enumerate(nd.sum(briefs, lb, range(1, nb + 1))) if v > 300]
        briefs &= np.isin(lb, big)
    # regions closed off by the art's own lines
    comp, ncomp = nd.label(a & ~nd.binary_dilation(ink, iterations=1))
    # a region that is mostly briefs is all briefs (the shaded parts too)
    if ncomp:
        frac = nd.mean(briefs, comp, range(1, ncomp + 1))
        briefs = briefs | np.isin(comp, [i + 1 for i, v in enumerate(frac) if v > .4])
    seeds = seed_masks(fr, a, ink, briefs, kit, near)
    far = ('B' if near == 'A' else 'A') if near else None
    ys, xs = np.where(a)
    y0, y1, x0, x1 = max(ys.min() - 2, 0), min(ys.max() + 3, F), max(xs.min() - 2, 0), min(xs.max() + 3, F)
    A, K = a[y0:y1, x0:x1], ink[y0:y1, x0:x1]
    # walking through skin costs 1 a pixel, crossing a drawn line costs a lot, leaving the body is impossible
    cost = np.where(A, np.where(K, INK_COST, 1.0), np.inf)
    best = np.full(A.shape, np.inf); lab = np.zeros(A.shape, np.uint8)
    # a limb part may only claim pixels near its own landmark line (or its seeds): this stops an arm
    # spreading over the hip it hangs beside. The trunk and head have no such limit.
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(float)
    reach = {}
    for L, p0, p1, r in segments(fr):
        if L >= 10:
            reach[L] = seg_dist(xx, yy, p0, p1) < r * 1.25
    # a fist stops at its knuckle line: hands may only be where the kit's fist silhouette is (plus a margin)
    fist = nd.binary_dilation(kit['gloves'], iterations=40)[y0:y1, x0:x1]
    for L in (PARTS['armA_hand'], PARTS['armB_hand']):
        reach[L] = reach[L] & fist if FIST_LIMIT else reach[L]
    # a part may only enter a closed-off region if it has seeds there, unless the region has no seeds at all
    C = comp[y0:y1, x0:x1]
    owners = {L: set(np.unique(C[m[y0:y1, x0:x1]])) - {0} for L, m in seeds.items()}
    seeded = set().union(*owners.values()) if owners else set()
    unseeded = np.isin(C, list(seeded), invert=True)
    for L, m in seeds.items():
        pts = np.argwhere(m[y0:y1, x0:x1])
        if not len(pts):
            continue
        acc, _ = MCP_Geometric(cost, fully_connected=True).find_costs(pts[::3])
        if near and NAMES[L].startswith('arm' + near):
            acc = acc - 6
        elif far and NAMES[L].startswith('arm' + far):   # side views: the far arm loses close calls
            acc = acc + 20
        acc = np.where(unseeded | np.isin(C, list(owners[L])), acc, np.inf)
        if L in reach:
            acc = np.where(reach[L] | nd.binary_dilation(m[y0:y1, x0:x1], iterations=10), acc, np.inf)
        upd = acc < best
        best[upd] = acc[upd]; lab[upd] = L
    lab[~A] = 0
    # fists are small and heavily outlined: a closed-off region that lies mostly within a fist's reach is
    # that fist, and fist labels found anywhere else are handed to the part around them
    Cn = comp[y0:y1, x0:x1]
    fistzone = np.zeros(A.shape, bool)
    for s_ in ('AB' if FIST_REGIONS else ''):
        el, wr = [np.array(p, float) for p in fr['a' + s_][1:3]]
        tip = wr + (wr - el) * .5
        cap = seg_dist(xx, yy, tuple(wr), tuple(tip)) < 62
        ids, cnt = np.unique(Cn[cap & (Cn > 0)], return_counts=True)
        for i, c in zip(ids, cnt):
            size = (Cn == i).sum()
            if size < 8000 and c / size > .6:
                lab[Cn == i] = PARTS[f'arm{s_}_hand']; fistzone |= Cn == i
    hands = np.isin(lab, [PARTS['armA_hand'], PARTS['armB_hand']])
    stray = hands & ~nd.binary_dilation(fistzone, iterations=4)
    if stray.any() and fistzone.any():
        other = A & ~hands
        idx = nd.distance_transform_edt(~other, return_distances=False, return_indices=True)
        lab[stray] = lab[idx[0][stray], idx[1][stray]]
    # the elbow rule: upper arm and forearm meet at the elbow crease, on the line that splits the angle
    # between the two arm bones (this is where a bracer or a sleeve cuff starts)
    for s_ in 'AB':
        sh, el, wr = [np.array(p, float) for p in fr['a' + s_][:3]]
        u1 = (sh - el) / max(np.hypot(*(sh - el)), 1); u2 = (wr - el) / max(np.hypot(*(wr - el)), 1)
        side = (xx - el[0]) * (u2[0] - u1[0]) + (yy - el[1]) * (u2[1] - u1[1])
        up_, fo_ = PARTS[f'arm{s_}_upper'], PARTS[f'arm{s_}_fore']
        arm = (lab == up_) | (lab == fo_)
        lab[arm & (side > 0)] = fo_
        lab[arm & (side <= 0)] = up_
        # and the same at the wrist: forearm and fist meet on the line that splits the wrist's angle
        pts = [np.array(p, float) for p in fr['a' + s_]]
        if len(pts) > 3:
            kn = pts[3]
            v1 = (el - wr) / max(np.hypot(*(el - wr)), 1); v2 = (kn - wr) / max(np.hypot(*(kn - wr)), 1)
            side2 = (xx - wr[0]) * (v2[0] - v1[0]) + (yy - wr[1]) * (v2[1] - v1[1])
            ha_ = PARTS[f'arm{s_}_hand']
            low = (lab == fo_) | (lab == ha_)
            lab[low & (side2 > 0)] = ha_
            lab[low & (side2 <= 0)] = fo_
    if far:                                           # side views: the far upper arm is behind the trunk,
        # except a piece that sticks out past the body's edge (kept, so a sleeve can cover it)
        fu = lab == PARTS[f'arm{far}_upper']
        lb_, n_ = nd.label(fu)
        for i in range(1, n_ + 1):
            piece = lb_ == i
            if piece.sum() < 400 or seg_dist(xx[piece], yy[piece], *fr['torso']).max() < FAR_SEED_GAP:
                lab[piece] = PARTS['chest']
    full = np.zeros((F, F), np.uint8); full[y0:y1, x0:x1] = lab
    # trunk labels far below the hips are stray outline pixels between the legs: give them to the legs
    hy = fr['torso'][1][1]
    yy_, xx_ = np.mgrid[0:F, 0:F]
    stray = (full > 0) & (full < 10) & (yy_ > hy + 140)
    if stray.any():
        legs = full >= 30
        idx = nd.distance_transform_edt(~legs, return_distances=False, return_indices=True)
        full[stray] = full[idx[0][stray], idx[1][stray]]
    # the briefs are pelvis, except where a hand sits on them
    # the briefs are pelvis, except under a fist: a fist pixel close to the fist's own line keeps its label
    # (knuckle highlights can be cream too); anything further out that is briefs-coloured is briefs
    yy_, xx_ = np.mgrid[0:F, 0:F].astype(float)
    core = np.zeros((F, F), bool)
    for s_ in 'AB':
        pts = [np.array(p, float) for p in fr['a' + s_]]
        tip = pts[3] if len(pts) > 3 else pts[2] + (pts[2] - pts[1]) * .5
        core |= (seg_dist(xx_, yy_, pts[2], tip) < 24) & (full == PARTS[f'arm{s_}_hand'])
    full[briefs & ~core] = PARTS['pelvis']
    # every drawn pixel gets a part: any the growth didn't reach take the label of the nearest labelled pixel
    drawn = rgba[..., 3] > 127
    gap = drawn & (full == 0)
    if gap.any() and (full > 0).any():
        idx = nd.distance_transform_edt(full == 0, return_distances=False, return_indices=True)
        full[gap] = full[idx[0][gap], idx[1][gap]]
    return full, ink, briefs


def build(dirs=('right', 'down', 'up')):
    os.makedirs(OUT, exist_ok=True)
    L = load()
    for d in dirs:
        sheet = np.asarray(Image.open(BASE_BY_DIR.get(d, BASE.format(d))).convert('RGBA'))
        labs, inks, brs = [], [], []
        kit = kit_masks(d)
        for f in range(5):
            k = {n: m[:, f * F:(f + 1) * F] for n, m in kit.items()}
            lab, ink, br = label_frame(sheet[:, f * F:(f + 1) * F], L[d][f], NEAR[d][f], k)
            labs.append(lab); inks.append(ink); brs.append(br)
        lab, ink, br = np.hstack(labs), np.hstack(inks), np.hstack(brs)
        BRIEFS_NOW[d] = br
        apply_fixes(d, lab, sheet)
        save(d, lab, ink, br, sheet)
        if d == 'right':                              # left is the mirror of right
            save('left', mirror(lab),
                 mirror(ink), mirror(br), mirror(sheet))
    json.dump({'parts': PARTS, 'frames': FRAMES, 'near': NEAR, 'frame_size': F, 'anchor': [512, 988]},
              open(os.path.join(OUT, 'parts.json'), 'w'), indent=1)


BRIEFS_NOW = {}


def apply_fixes(d, lab, sheet=None):
    """Apply the reviewed corrections in tools/bodymap_fixes.json: polygons relabelled ("polygon", "from", "to"),
    then labels copied from another frame where the art is the same pixels moved ("copy_from": frame, "dx", "dy",
    "parts"): used where a frame reuses another frame's upper body (walk V2's walk 4 is walk 2's, moved back)."""
    from PIL import ImageDraw
    fixes = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bodymap_fixes.json')))['fixes']
    for fx in fixes:
        if fx['dir'] != d or 'copy_from' in fx:
            continue
        poly = Image.new('L', (F, F), 0)
        ImageDraw.Draw(poly).polygon([tuple(p) for p in fx['polygon']], fill=1)
        inside = np.asarray(poly) > 0
        sl = lab[:, fx['frame'] * F:(fx['frame'] + 1) * F]
        hit = inside & np.isin(sl, [PARTS[n] for n in fx['from']])
        if fx.get('skip_briefs'):                     # leave the briefs themselves alone
            hit &= ~BRIEFS_NOW[d][:, fx['frame'] * F:(fx['frame'] + 1) * F]
        sl[hit] = PARTS[fx['to']]
    for fx in fixes:
        if fx['dir'] != d or 'copy_from' not in fx or sheet is None:
            continue
        f, g = fx['frame'], fx['copy_from']; dx, dy = fx.get('dx', 0), fx.get('dy', 0)
        src_lab = np.roll(lab[:, g * F:(g + 1) * F], (dy, dx), axis=(0, 1))
        src_px = np.roll(sheet[:, g * F:(g + 1) * F], (dy, dx), axis=(0, 1))
        dst_px = sheet[:, f * F:(f + 1) * F]
        same = (np.abs(src_px.astype(int) - dst_px.astype(int)).max(2) <= 2) & (dst_px[..., 3] > 127)
        hit = same & np.isin(src_lab, [PARTS[n] for n in fx['parts']])
        lab[:, f * F:(f + 1) * F][hit] = src_lab[hit]


def mirror(a):
    """Mirror each 1024 frame of a 5-frame strip in place (frame order kept)."""
    return np.concatenate([a[:, f * F:(f + 1) * F][:, ::-1] for f in range(5)], axis=1)


def save(d, lab, ink, br, sheet):
    Image.fromarray(lab).save(os.path.join(OUT, f'{d}_labels.png'))
    Image.fromarray((ink * 255).astype(np.uint8)).save(os.path.join(OUT, f'{d}_ink.png'))
    Image.fromarray((br * 255).astype(np.uint8)).save(os.path.join(OUT, f'{d}_briefs.png'))
    col = np.zeros(lab.shape + (4,), np.uint8)
    for k, c in COLOURS.items():
        if k:
            col[lab == k] = (*c[:3], 255)
    body = sheet.astype(float)
    mix = col.astype(float)
    m = col[..., 3:] > 0
    out = np.where(m, mix * .6 + body * .4, body)
    out[..., 3] = sheet[..., 3]
    out[ink] = (0, 0, 0, 255)
    im = Image.fromarray(out.astype(np.uint8))
    bg = Image.new('RGBA', im.size, (255, 255, 255, 255)); bg.alpha_composite(im)
    bg.convert('RGB').resize((5 * 400, 400), Image.LANCZOS).save(os.path.join(OUT, f'{d}_preview.png'))


if __name__ == '__main__':
    build()
    print('wrote', OUT)

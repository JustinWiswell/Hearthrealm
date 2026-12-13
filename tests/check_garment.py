"""Check a built garment for the mistakes we kept finding by eye.

For every frame it counts:
  briefs   cream briefs left showing (should be 0 for anything worn on the hips, unless "hides_briefs": false)
  gaps     patches of skin enclosed by the cloth: slivers and pinholes (should be 0)
  hands    cloth drawn over a hand or forearm (should be 0)
  bare     for garments with no cuts (gloves): any of the parts it covers left showing; for boots, any of the feet
  crossings  the art's leg contour lines (a leg drawn in front of the other, the line between the feet) that
           fall inside the garment must show on it as a dark line, so crossing legs stay readable
  fists    cloth on the reviewed reference map of forearms and fists (art/reference/arms). That
           map is frozen, so a later change to the body map that loses a fist still gets caught.
           False alarms a person has checked can be listed in tests/check_exceptions.json
and writes close-ups of any frame that fails to build/items/<name>/check/.

Run: python3 -I tests/check_garment.py trousers        (exit code 1 if anything fails)
"""
import os, sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from bodymap import PARTS, F, BASE, BASE_BY_DIR, OUT as MAPS

item = sys.argv[1]
recipe = json.load(open(os.path.join(ROOT, 'items', item + '.json')))
built = os.path.join(ROOT, 'build', 'items', item)
outdir = os.path.join(built, 'check'); os.makedirs(outdir, exist_ok=True)
ARMS = [PARTS[f'arm{s}_{p}'] for s in 'AB' for p in ('fore', 'hand')]
MIN = {'briefs': 20, 'gaps': 25, 'hands': 25, 'fists': 25, 'bare': 25, 'crossings': 25}   # ignore single stray pixels at edges
REF = {}
LMS_CACHE = {}
BODY_CACHE = {}
OVER_CACHE = {}
EXC = json.load(open(os.path.join(ROOT, 'tests', 'check_exceptions.json')))['exceptions']
bad = 0
for d in ('right', 'left', 'down', 'up'):
    lab = np.asarray(Image.open(os.path.join(MAPS, f'{d}_labels.png')))
    br = np.asarray(Image.open(os.path.join(MAPS, f'{d}_briefs.png'))) > 0
    mask = np.asarray(Image.open(os.path.join(built, f'{d}_mask.png'))) > 127
    body = np.asarray(Image.open(os.path.join(MAPS, f'{d}_labels.png'))) > 0
    for f in range(5):
        sl = slice(f * F, (f + 1) * F)
        m, L, B = mask[:, sl], lab[:, sl], br[:, sl]
        found = {}
        # anything worn on the hips hides the underwear, unless the recipe says it's a top worn over trousers
        # ("hides_briefs": false, e.g. a hip-length tunic): then the trousers' own check covers the briefs
        if 'pelvis' in recipe['covers'] and recipe.get('hides_briefs', True):
            found['briefs'] = B & ~m
        ink = np.asarray(Image.open(os.path.join(MAPS, f'{d}_ink.png')))[:, sl] > 0
        enclosed = nd.binary_fill_holes(m) & ~m & (L > 0) & ~np.isin(L, ARMS)
        found['gaps'] = enclosed
        worn_on_arms = any(c.endswith(('_fore', '_hand')) for c in recipe['covers'])
        if not worn_on_arms:                          # gloves and bracers are meant to be on the arms
            found['hands'] = m & np.isin(L, ARMS) & ~nd.binary_dilation(ink, iterations=2)   # skin, not the outline
        # everything the recipe says it covers is covered (cuffs and the waistband are cut on purpose)
        if not any(recipe.get(k) for k in ('cuffs', 'waist', 'hem', 'sleeves', 'boot_top')):
            want = np.isin(L, [PARTS[c] for c in recipe['covers'] if not c.endswith('_fore') or not recipe.get('cuff_at_pinch')])
            if recipe.get('cuff_at_pinch'):               # the fist must be covered up to the cuff's curved edge
                from garment import pinch_cut
                from landmarks import load as _load
                LMS = LMS_CACHE.setdefault('lm', _load())
                want &= ~pinch_cut(L, LMS[d][f], recipe['cuff_at_pinch'].get('bow', 6))
            found['bare'] = want & ~m & ~nd.binary_dilation(ink, iterations=2)
        elif recipe.get('boot_top'):
            # boots are cut on purpose at their top, partway up the shin: everything below it (the foot and the
            # lower shin, 15 px of slack for the smoothed top edge) must be covered. Uses the leg points, not the
            # body map's foot labels (it often calls the foot shin)
            from garment import hem_keep
            from landmarks import load as _load
            from bodymap import seg_dist
            LMS = LMS_CACHE.setdefault('lm', _load())
            fr_ = LMS[d][f]; fv = d in ('down', 'up')
            bt = recipe['boot_top']['front' if fv else 'side']
            yy_, xx_ = np.mgrid[0:F, 0:F].astype(float)
            dist = {g: np.minimum(seg_dist(xx_, yy_, *fr_['l' + g][1:3]), seg_dist(xx_, yy_, *fr_['l' + g][2:4])) for g in 'AB'}
            legpx = np.isin(L, [PARTS[c] for c in recipe['covers']])
            want = np.zeros_like(legpx)
            for leg, other in (('A', 'B'), ('B', 'A')):
                mine = legpx & (dist[leg] <= dist[other])
                want |= mine & ~hem_keep(fr_, leg, bt['up'] - 15, -bt.get('bow', 6), fv)
            found['bare'] = want & ~m & ~nd.binary_dilation(ink, iterations=2)
        # crossing legs stay readable: where the art draws a leg's contour inside the garment, the garment shows a
        # dark line there too (within 3 px): darker than the cloth around it, or the outline colour
        if np.isin(L, [PARTS[k] for k in PARTS if k.startswith('leg')]).any() and any(c.startswith('leg') for c in recipe['covers']):
            from garment import leg_contours
            bodyf = BODY_CACHE.setdefault(d, np.asarray(Image.open(BASE_BY_DIR.get('right' if d == 'left' else d, BASE.format('right' if d == 'left' else d))).convert('RGBA')))
            bf = bodyf[:, f * F:(f + 1) * F]
            if d == 'left':
                bf = bodyf[:, f * F:(f + 1) * F][:, ::-1]
            cont = leg_contours(bf, L, br[:, sl] if br is not None else None)
            # the line's centre path, not its full width: the garment may draw it thinner than the art does
            from skimage.morphology import skeletonize
            req = skeletonize(cont) & nd.binary_erosion(m, iterations=recipe.get('outline', 3) + 2)
            if req.any():
                ov = OVER_CACHE.setdefault(d, np.asarray(Image.open(os.path.join(built, f'{d}_overlay.png')).convert('RGBA')))
                o = ov[:, sl, :3].astype(float).mean(2)
                local = nd.uniform_filter(np.where(m, o, 0), 21) / np.maximum(nd.uniform_filter(m.astype(float), 21), 1e-3)
                dark = m & ((o < .62 * local) | (o < 40))
                found['crossings'] = req & ~nd.binary_dilation(dark, iterations=3)
        # second opinion that does not move when the body map changes: the reviewed, frozen map of
        # forearms and fists in art/reference/arms. Cloth well inside it means a fist got covered.
        ref = REF.get(d) if not worn_on_arms else 0
        if ref is None:
            r = np.asarray(Image.open(os.path.join(ROOT, 'art', 'reference', 'arms', f'{"right" if d == "left" else d}_forearms_fists.png'))) > 127
            if d == 'left':
                r = np.concatenate([r[:, i * F:(i + 1) * F][:, ::-1] for i in range(5)], 1)
            REF[d] = ref = nd.binary_erosion(r, iterations=3)
        if not worn_on_arms:
            found['fists'] = m & ref[:, sl] & ~nd.binary_dilation(ink, iterations=2)
        msgs = []
        for k, px in found.items():
            lb, n = nd.label(px)
            sizes = nd.sum(px, lb, range(1, n + 1)) if n else []
            big = [int(v) for v in sizes if v >= MIN[k]]
            allowed = next((e['max_px'] for e in EXC if e['item'] == item and e['dir'] == d
                            and e['frame'] == f + 1 and e['check'] == k), None)
            if big and allowed is not None and sum(big) <= allowed:
                print(f'ok   {d} frame {f + 1}: {k} {sum(big)} px (reviewed exception)')
                continue
            if big:
                msgs.append(f'{k}: {len(big)} patch(es), {sum(big)} px')
                ys, xs = np.where(np.isin(lb, [i + 1 for i, v in enumerate(sizes) if v >= MIN[k]]))
                cy, cx = int(ys.mean()), int(xs.mean())
                bodyim = Image.open(BASE_BY_DIR.get('right' if d == 'left' else d, BASE.format('right' if d == 'left' else d))).convert('RGBA')
                if d == 'left':
                    bodyim = Image.fromarray(np.concatenate([np.asarray(bodyim)[:, i * F:(i + 1) * F][:, ::-1] for i in range(5)], 1))
                im = Image.new('RGBA', (F, F), (106, 138, 74, 255)); im.alpha_composite(bodyim.crop((f * F, 0, (f + 1) * F, F)))
                ov = np.zeros((F, F, 4), np.uint8); ov[m] = (63, 81, 132, 230); ov[np.isin(lb, [i + 1 for i, v in enumerate(sizes) if v >= MIN[k]])] = (255, 0, 255, 255)
                im.alpha_composite(Image.fromarray(ov))
                box = (max(cx - 110, 0), max(cy - 110, 0), min(cx + 110, F), min(cy + 110, F))
                im.crop(box).resize((440, 440), Image.NEAREST).convert('RGB').save(os.path.join(outdir, f'{d}_{f + 1}_{k}.png'))
        if msgs:
            bad += 1
            print(f'FAIL {d} frame {f + 1}: ' + '; '.join(msgs))
print('all frames pass' if not bad else f'{bad} frame(s) need attention')
sys.exit(1 if bad else 0)

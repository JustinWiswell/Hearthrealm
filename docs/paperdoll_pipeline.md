# Paper-doll gear pipeline

Gear is built from recipes, not painted frame by frame.

## 1. Body-part maps (`tools/bodymap.py`)

Every pixel of every body frame (1024, right/down/up; left mirrors right) is labelled with the body part you can see there: head, neck, chest, belly, pelvis, and for each arm (A, B) upper / fore / hand, for each leg (A, B) thigh / shin / foot. Because the label is the *visible* part, anything in front of a covered part (a fist on the hip) keeps its own label, so gear never covers it.

Glove rule: a glove cuff ends at the wrist's pinch point (the narrowest place between mid-forearm and the fist) and never covers forearm past it. The cuff edge is always curved: it meets the pinch at the arm's edges and dips toward the hand in the middle, more on wider cuffs. When a fist points at the viewer and there's no clear pinch, the placed wrist point is used.

Arm split rule (what bracers, gloves and sleeves follow): the upper arm and forearm meet at the elbow crease, and the forearm and fist meet at the wrist. Each boundary is the line that splits the joint's angle, so it moves with the arm as it swings. Side views also carry a knuckle point per arm, so the fist ends where the drawn knuckles end.

How: each part grows outward from seeds (its landmark line from `docs/walk_cycle.md`, plus the inside of the gear kit's hand-made silhouettes). Growing across the art's own ink lines is expensive, so boundaries follow the drawn outlines. The cream briefs count as pelvis. In side views the arm nearer the camera changes during the walk: arm A (toward the back of the body) is near in walk 1, walk 2 and idle, and arm B (swinging forward across the chest) is near in walks 3 and 4. `NEAR` in `tools/bodymap.py` records this per frame, and `parts.json` carries it to the garment builder. The far arm's upper arm is behind the trunk; only a piece sticking out past the body keeps its label.

Corrections the automatic pass gets wrong go in `tools/bodymap_fixes.json` as small labelled polygons, each with a note.

Outputs: `build/bodymap/<dir>_labels.png` (label ids, see `parts.json`), `_ink`, `_briefs`, and `_preview.png` to check by eye.

## 2. Garment recipes (`items/<name>.json`, built by `tools/garment.py`)

A recipe lists the parts a garment covers and how its edges are cut: waistband height above the briefs, cuff height above each ankle (side and front views separately), how far the cloth may bulge past the skin, cloth across the crotch, colour and outline. Changing a colour or a cuff height is a one-line edit; a new garment is a new file.

Outputs: `build/items/<name>/<dir>_mask.png` and `<dir>_overlay.png` (5 frames of 1024, aligned to the body), plus `walk.gif` to review on a phone.

Recipe options so far: `covers`, `waist`, `cuffs`, `crotch_bridge`, `bulge`, `sleeves`, `hem`, `seams`, `cuff_at_pinch`, `keep_lines`, `far_shade` (default 0.85), `near_sleeve.strength` (default 0.5), `joint_px` (default 60), plus colour, shade, outline.

**Layers.** In side views each garment is painted as three layers, back to front: the far arm, the body, the near arm (`layers()` in `tools/garment.py`, from the per-frame near arm). An edge is drawn wherever a layer is in front of something: the body's ink edge runs over the far arm, whether that arm is in a sleeve or bare, so the far arm reads as passing behind the body. The near arm's sleeve gets a soft fold along its edge over the body, except within `joint_px` of the shoulder, where it joins. Cloth on the far arm is a shade darker (`far_shade`). Front and back views are a single layer. This replaces the earlier per-case rules (far-sleeve line, underarm fold, forearm-sliver cover). Cloth is shaded from the body's light, with the body's drawn lines and the briefs smoothed out so anatomy doesn't show through. Items so far: trousers, gloves, tunic.

## In the game

`tools/game_items.py trousers:9.9 tunic:10.0 gloves:11.2` writes built items into the art-pass game as `ITEM_DEFS.pd_<name>` (the number is the draw layer). The debug menu's "Recipe gear" button wears them in place of the equipped torso and legs art.

## 3. Checks (`tests/`)

- `check_garment.py <name>` fails if briefs show, skin is enclosed by cloth, or cloth covers a hand or forearm, and saves close-ups of each failure.
- It also checks every frame against `art/reference/arms/`: a reviewed, frozen map of the forearms and fists. The body map can change as it's improved; the reference doesn't, so a change that loses a fist under cloth is still caught. Refresh the reference only after reviewing a new one by eye.
- `tests/check_exceptions.json` lists false alarms a person has looked at and accepted, each with a pixel limit and a note.
- `compare_masks.py` and `sheet.py` compare a rebuilt garment with an approved one.

## Rebuild everything

    python3 -I tools/bodymap.py
    python3 -I tools/garment.py items/trousers.json
    python3 -I tests/check_garment.py trousers

## Known limits

- Arm points in every view were re-placed on the 1024 art (see `art/reference/arms/arm_points_*.png`). Leg points are still the rougher originals; leg A/B can swap low on the legs. Gear that differs per leg (a single knee pad) will need better leg labels.
- The gear kit's own fist outlines (drawn at 256) are too rough to check against: they missed a covered fist and raised false alarms, which is why the reference map exists.

**Hems and the briefs check.** A hem's `level` (0-1) takes out that much of the hips' tilt so it hangs flatter. Anything covering the pelvis must hide the briefs on its own, unless its recipe says `"hides_briefs": false`: a top worn over trousers, like the hip-length tunic. Then the trousers' own check covers the briefs.

**Crotch fill.** `crotch_bridge` fills the gap between the legs below the crotch, in px; it can be one number or per view (`{"side": 20, "front": 120}`). The trousers use a small fill in the side view so no triangle of cloth hangs between the legs, and a full one in the front and back views.

**Collar band.** `collar.band` is the neckband's depth in px; `collar.rib` (`highlight`, `line`) draws it as a sewn band, with a soft highlight under its top edge and a thin dark line along its bottom edge. `collar.reach` (x the neckline's width, default 1.8) is how far past the scoop the neckline sets the edge; wide enough that the switch to the body's own edge happens off the shoulders.

**Lines inside cloth.** `keep_lines` carries the body's drawn lines through the cloth as folds. The gloves use it (thumbs, knuckles); the trousers don't, so the briefs' edges and muscle lines don't show through them.

**Boots** (`items/boots.json`). `boot_top` cuts each leg partway up its shin (`up` px above the ankle, square across the shin in side views, level in front and back views). `smooth` blurs the outline so the toes don't show, `sole` darkens a band along the bottom edge, and `leg_seam` draws an outline where one leg's boot meets the other's (a boot crossing in front of the other). They're drawn over the trousers, so the trouser legs read as tucked in. The check for boots requires everything below the boot top to be covered (15 px of slack for the smoothed edge), from the leg points rather than foot labels, since the body map often labels the foot as shin.

**Unlabelled pixels.** Any drawn pixel the body map's growth doesn't reach takes the label of its nearest labelled neighbour (only walk 4's Gemini legs had any: 854 px).

### Crossing legs: `carry_contours` and the crossings check

`"carry_contours": true` (boots, trousers) carries the art's own leg lines through the garment, so a leg passing in front
of the other stays readable. `leg_contours()` in `tools/garment.py` finds the dark lines inside the leg area that join the
silhouette outline (pieces of 120 px or more, nothing within 16 px of the briefs). The garment draws them as an even 3 px
line along the middle of the art's line, not at its full width, since the art's line widens into shadow where legs touch.

`tests/check_garment.py` has a **crossings** check: along the middle of every such line inside the garment (away from its
outline), the garment must show a dark line within 3 px. It fails boots built without `carry_contours`.

# Paper-doll animation specification — v1

## Verified source facts
- Source PNG: `human_paperdoll_walk_base_v1.png`
- Image dimensions: **576 × 96 px**
- Pixel format: **RGBA**
- Frame grid: **6 columns × 1 row**, each cell **96 × 96 px**
- Alpha channel contains transparent pixels.
- Measured alpha bounds in each frame: x varies by pose; y starts at 15 and ends at 91 (exclusive bottom 91 in Pillow's bounding-box convention).
- The current sprites are a prototype. Grid and alpha are checked; motion quality and rig anchors are not fully validated.

## Shared animation contract
- Direction: right-facing canonical art.
- Frame order: left to right.
- Initial walk timing: 10 fps (100 ms/frame), looping. Treat this as a provisional gameplay setting and tune after previewing the loop.
- Cell origin: top-left of each 96×96 cell.
- Provisional shared foot/ground anchor: `(48, 91)`. All future frames and equipment layers must use the same ground reference. The actual visible feet move during a walk; the anchor is a coordinate convention, not a claim that both feet touch the ground in every frame.
- Use nearest-neighbor scaling for pixel-art rendering.

## Paper-doll layering
Recommended back-to-front order:
1. Rear hand / rear weapon parts, when needed
2. Rear leg and boot
3. Base body (skin + plain underwear only)
4. Trousers and belt
5. Shirt / torso armor
6. Front arm / glove
7. Held weapon or shield
8. Cloak / back accessory (split into behind-body and front flap if required)
9. Hair and beard
10. Foreground effects

The exact stack can vary by item; a cloak or weapon may need multiple layers to pass correctly around the body.

## Anchor policy
`paperdoll_anchor_template.csv` is intentionally blank for moving attachment points. Do not invent a single fixed hand point for all six frames: hands, shoulders, and weapon grips move with the animation. Record per-frame anchors after the base walk cycle is visually approved. Use the same anchor coordinates for all compatible equipment assets.

## Acceptance checks before creating equipment
- [ ] Preview the 6-frame loop and confirm the first/last transition is natural.
- [ ] Confirm the character remains inside each 96×96 cell.
- [ ] Confirm the ground reference stays consistent.
- [ ] Measure per-frame hand, head, back/cloak, and waist anchors.
- [ ] Ensure base body has no clothing other than underwear.
- [ ] Confirm hair is separated from the body before supporting hairstyle swaps.
- [ ] Test a simple shirt, cloak, and sword overlay across all six frames.
- [ ] Verify no layer clips cell boundaries and all PNGs preserve alpha.

## Important limitation
This package defines the shared contract and anchor template. It does **not** claim the existing art is already fully rigged: the current source has hair baked into the body, and attachment anchors other than the provisional foot reference still need visual authoring.

# Hearthrealm — Walk Cycle Spec

Reference for the player character's walk and idle animation on the **1024 paper-doll master**, the primary body in the game. The side view uses **walk V2** (`art/walk_v2/`, built by `tools/walk_v2.py`): walk 1, walk 2 and idle are V1's; walk 3 is walk 1's legs under V1 walk 3's upper body, with the trailing leg in front; walk 4 is walk 2's upper body (moved back 26 px) over legs drawn by Gemini, the near leg passing in front of the standing far leg. Each leg takes its own step, and at the matching walk speed (189 art px per frame, about 309 px/s in game) the planted feet stay within about 25 art px of still. V1's side frames stay in `art/gear_kit/base_1024/`. Use it when painting gear, generating art, or wiring animation code.

## At a glance

| | |
|---|---|
| Frames per direction | 5: `walk_01`–`walk_04`, then `idle_05` |
| Frame size | 1024 × 1024 px, transparent PNG |
| Sheet layout | One horizontal strip per direction, 5120 × 1024, frames left to right |
| Walk playback | Frames 1–4, looping, **6 fps** (≈167 ms per frame, ≈0.67 s per loop) |
| Idle playback | Frame 5 only, held (1 fps loop) |
| Directions | `right`, `down`, `up`, `left` |
| Left | Pixel-exact horizontal mirror of right. The game draws right flipped; never author left separately |
| Anchor (feet) | **(512, 988)** in every frame, every direction |
| Figure height | ≈928 px in side views, ≈896 px in front/back views |
| Legacy grid | Exactly 4× the old 256 grid (anchor 128,248), so 256-grid coordinates × 4 = 1024 coordinates |

## Frame by frame (side view, facing right)

Descriptions come from the joint landmarks in the appendix. "A" and "B" are the landmark set's labels for the two arms and two legs.

| Frame | Legs | Arms |
|---|---|---|
| `walk_01` | Widest stride: leg B reaches forward, leg A trails behind, both feet near the ground | Opposite swing: arm B forward with the fist out front, arm A back |
| `walk_02` | Legs come together under the hips. Leg B stands; leg A's foot lifts up behind it | Both arms close to the body |
| `walk_03` | Leg A planted; leg B's knee lifts forward with the foot off the ground | Arm B swings forward again, arm A back |
| `walk_04` | Leg B planted forward; leg A pushes off behind, heel up | Arms mid-swing |
| `idle_05` | Standing, feet together and flat | Arms hanging at the sides, slight bend at the elbow |

Front and back views keep the head and torso fixed (head 516,104 to 516,232) and show the walk through the legs and arms: alternating knee lift and small arm swings around the idle pose.

## Rules for anything drawn on top

These come from the master's production rules (`docs/EQUIPMENT_WORKFLOW.md`) and our working rules.

- **The base body is locked.** Don't change its pose, silhouette, face, skin, hands, feet, stride or the 6 fps timing.
- **Gear is a separate transparent layer** at the same 1024 frame size, lined up pixel for pixel with the base frame it sits on. Never scale, warp or re-pose the base to fit gear.
- **Frame-based sprites only.** No arm rig, rotations or skeletal animation in the game.
- **Watch arm occlusion.** Swinging forearms and fists pass in front of the hips in `walk_02`–`walk_04`; gear must leave the hands and forearms showing where they're in front.
- **Order of work:** get the equipped idle approved first, then each walk frame, then check the actual loop before exporting.
- **Generated art is reference only** until it's been aligned to these frames and checked against the base.

## How the game uses it

- Sprite set `base`: `frameW 1024, frameH 1024, cols 5, anchor [512,988]`, animations `walk {frames [0,1,2,3], fps 6, loop}` and `idle {frames [4], fps 1, loop}`.
- Gear is drawn as layered overlays on the same frame index. For example, trousers come in two layers: a waist layer under the tunic (layer 9.9) and the main trouser layer over it (layer 10.3).
- Gear built on the older 256 grid is scaled up 4× automatically, but anything new should be built at 1024.

## Files

| What | Where |
|---|---|
| Base sheets | `character/<dir>/<dir>_5frame_1024.png` in `Hearthrealm_1024_PaperDoll_Master_V1` |
| Single frames | `character/<dir>/walk_01.png` … `idle_05.png` |
| Blank gear canvases | `equipment/blank_overlays/` |
| Original 512 strips (fallback only) | `source_512/` |
| Approved trouser shapes | `legs_1024/` in `Hearthrealm_Gear_Silhouette_Kit.zip` |

## Appendix — joint landmarks (1024 coordinates)

Each entry is a list of points along the limb, top to bottom:

- `head`: crown, chin
- `torso`: neck base, hips
- `aA` / `aB`: shoulder, elbow, wrist, and the end of the fist at the knuckles. In front/back views A is the arm on the viewer's left
- `lA` / `lB`: hip, knee, ankle, toe

Left is the mirror of right: use `x' = 1023 − x`.

The arm points in every view were re-placed on the 1024 art in December 2026: the elbow point sits at the elbow crease, which is where a bracer or sleeve cuff starts. Arm A is the near (camera-side) arm; arm B is the far arm.

```
# right
walk_01: head 560,96 544,224; torso 532,248 496,528; aA 455,310 377,475 370,542 370,605; aB 535,320 570,460 660,470 725,480; lA 480,560 400,752 288,880 392,960; lB 544,560 608,768 652,920 800,872
walk_02: head 588,96 584,228; torso 560,248 548,520; aA 475,310 470,485 510,540 550,605; aB 617,315 617,470 630,520 645,550; lA 568,568 600,728 424,820 472,904; lB 580,560 528,748 504,900 600,968
walk_03: head 584,96 580,224; torso 556,248 540,520; aA 455,320 400,455 377,520 377,575; aB 530,335 580,470 675,495 730,500; lA 480,560 400,752 288,880 392,960; lB 544,560 608,768 652,920 800,872
walk_04: head 562,96 558,228; torso 534,248 522,520; aA 449,310 444,485 484,540 524,605; aB 591,315 591,470 604,520 619,550; lA 545,568 592,742 425,828 470,918; lB 560,560 532,745 510,905 602,968
idle_05: head 548,96 544,224; torso 512,248 504,520; aA 445,325 430,475 445,555 465,615; aB 560,340 595,460 610,545 617,600; lA 472,560 456,744 464,928 592,968; lB 536,560 528,744 528,928 632,960

# down
walk_01: head 516,104 516,232; torso 516,256 516,520; aA 384,327 359,446 384,477 440,527; aB 630,327 659,446 652,534 656,596; lA 464,560 448,720 448,880 456,928; lB 556,560 564,744 556,912 544,980
walk_02: head 516,104 516,232; torso 516,256 516,520; aA 384,327 365,477 377,565 371,609; aB 630,327 652,465 646,565 652,615; lA 464,560 456,728 436,880 436,928; lB 564,560 556,728 556,920 564,976
walk_03: head 516,104 516,232; torso 516,256 516,520; aA 384,327 362,452 365,540 368,590; aB 634,327 665,446 652,496 602,527; lA 464,560 464,740 464,888 456,980; lB 564,560 564,728 564,880 564,928
walk_04: head 516,104 516,232; torso 516,256 516,520; aA 387,327 362,465 371,559 365,615; aB 630,327 656,465 659,559 659,618; lA 464,560 448,740 448,912 448,976; lB 556,560 564,728 544,860 544,904
idle_05: head 516,104 516,232; torso 516,256 516,520; aA 392,327 362,471 374,571 368,621; aB 627,327 656,471 656,571 659,624; lA 464,560 464,740 464,928 456,976; lB 572,560 572,740 572,928 580,976

# up
walk_01: head 516,104 516,232; torso 516,256 516,520; aA 387,327 365,452 384,540 377,590; aB 640,327 634,459 615,490 609,496; lA 464,560 448,728 448,860 448,896; lB 556,560 556,740 544,928 544,976
walk_02: head 516,104 516,232; torso 516,256 516,520; aA 387,327 365,459 377,552 374,596; aB 630,327 656,459 652,552 656,596; lA 464,560 448,728 436,860 428,900; lB 564,560 564,740 564,928 564,976
walk_03: head 516,104 516,232; torso 516,256 516,520; aA 377,327 360,430 378,455 402,496; aB 630,327 656,452 659,552 652,602; lA 464,560 464,740 464,920 464,976; lB 564,560 564,728 552,860 552,896
walk_04: head 516,104 516,232; torso 516,256 516,520; aA 384,327 362,456 374,552 371,596; aB 630,327 656,456 656,552 659,596; lA 464,560 448,740 448,860 448,900; lB 556,560 564,740 556,928 556,976
idle_05: head 516,104 516,232; torso 516,256 516,520; aA 392,327 365,465 377,565 374,612; aB 627,327 656,465 656,565 662,612; lA 464,560 464,740 464,928 456,976; lB 572,560 572,740 572,928 580,976
```

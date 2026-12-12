# Hearthrealm 1024 paper-doll master — production rules

- Bald base artwork is locked, immutable. These 1024 assets are the visual production baseline. The original 512 sprite strips under `source_512/` are preserved untouched as structural fallbacks.
- All directions are represented by walk_01 through walk_04, then idle_05. Walk frame playback is 6 FPS.
- Right uses the locked Heel Plant V4. Left is a pixel-exact horizontal mirror of right per frame. Up/down are approved source-derived validation sprites.
- Equipment must be painted **over the actual corresponding 1024 base PNG**, using its exact pose and coordinates. Use `equipment/blank_overlays/` as transparent canvases; guides under `equipment/painting_guides/` are visual references only. Do not scale or warp the base.
- Do not use generated alternate poses as game files. Do not edit pose, silhouettes, faces, skin, arms, hands, feet, stride or 6 FPS.
- For armor/robes/other chest gear, retain the approved body massing. Always inspect near/far arm occlusion and do not cover protected hands.
- These blank layers are templates only. They contain **no finished equipment**. Paint and approve an equipped idle first, then each walk frame; validate actual looping before game export.
- The animation previews are GIFs and are review-only. The source PNGs retain transparency.

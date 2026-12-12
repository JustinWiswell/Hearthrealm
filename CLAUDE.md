# Working on Hearthrealm

Read `docs/dev_instructions.md` and `docs/walk_cycle.md` before touching characters, gear or animation.

## Workflow

- This repo is the source of truth. Work in a clone of it, never only in a chat workspace: workspaces get wiped.
- Don't update the game artifact for every change. Send previews (images or GIFs) first; rebuild and publish the game only after the developer has looked at them and approved.
- Every time a game build is published as an artifact, commit the same file here in the same turn. Message: `Art Pass vN: <what changed>` (or `Game vN: …` for the main game), where N is the artifact's version number.
- Commit build scripts and test scripts too (`tools/`, `tests/`), so any asset can be rebuilt from this repo.
- Keep approved art. New versions go beside the old ones or replace them in a commit that says so; never silently overwrite approved art.
- The developer works only on iPhone: send previews as images or GIFs, and keep downloads to files that open on a phone.

## Building gear

Gear comes from recipes: see `docs/paperdoll_pipeline.md`. Rebuild with `tools/bodymap.py`, `tools/garment.py items/<name>.json`, and run `tests/check_garment.py <name>` before showing or shipping a garment. Fix wrong body labels in `tools/bodymap_fixes.json`, never by patching one garment.

## Process rules

- When the developer gives feedback or notes, propose options before changing anything.
- When the developer makes a direct request, do it straight away.
- Check before claiming something works, and say which of proposed / implemented / verified it is.

## Art rules

- Frame-based sprites with gear overlays aligned to the same frames. No skeletal rig in the game.
- Base body frames are 1024 × 1024, feet anchored at (512, 988); 5 frames per direction (walk 1–4 at 6 fps, idle); left is a mirror of right.
- Monsters are plain sprites (no gear layers), facing right, mirrored in game.

# Hearthrealm

A single-player browser RPG inspired by The Realm Online, built as vanilla HTML/Canvas for iPhone. Multiplayer comes later.

## What's here

| Folder | Contents |
|---|---|
| `game/` | The playable game. `hearthrealm.html` is the main game, one self-contained file |
| `game/artpass/` | The art-pass branch (1024 paper-doll body, side-on battles, painted zones, goblin sprite). See the note below |
| `art/paperdoll_master_1024/` | The 1024 paper-doll body: 5 frames × right/down/up, left mirrors right |
| `art/gear_kit/` | Gear silhouette kit: body at 1024, approved trouser shapes (`legs_1024`), masks and painting guides |
| `art/goblin/` | Goblin sprite: 5 frames of 512 (walk 1–4, idle), facing right, feet at (256, 494); `source/` holds the Gemini sheets |
| `art/references/` | Concept art used as reference, not as game art |
| `docs/` | Walk cycle spec, paper-doll spec, development instructions |
| `experiments/` | Side tests: 3D mannequin, puppet rig, oblique 3D town camera |
| `archive/` | Earlier art exports kept for history |

## Playing it

Open `game/hearthrealm.html` in Safari. The live builds are also published as Claude artifacts.

## The art-pass build

The art-pass game (artifact "Hearthrealm Art Pass", version 86) is about 10 MB, mostly embedded art, and couldn't be pulled into this repo from the artifact when the repo was set up. It gets committed to `game/artpass/` the next time it's rebuilt or republished.

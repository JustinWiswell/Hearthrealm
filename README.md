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

Open https://justinwiswell.github.io/Hearthrealm/ in Safari: it opens the current art-pass build. The older main game is at `game/hearthrealm.html`.

## The art-pass build

`game/artpass/hearthrealm_artpass.html` is the build published as the Claude artifact "Hearthrealm Art Pass". It's about 13 MB because all its art is embedded. Each published version is committed here as `Art Pass vN`.

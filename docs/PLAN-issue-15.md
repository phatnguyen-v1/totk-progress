# Plan: bring the BotW app's 1.0 updates to TotK (issue #15)

Written 2026-12-15. Request: [totk-progress#15](https://github.com/phatnguyen-v1/totk-progress/issues/15)
("Area/location names, hints, teleport etc."). Compared: totk-progress v1.9.1 and botw-progress v1.0.1.

## Summary

- Almost everything can be ported. Names, hints and new layers come from the game files, so they need nothing from
  TotK Recomp.
- **Teleport can't be done now.** Recomp's control socket
  ([PR #1148](https://github.com/valentderah/totk-pc-recomp/pull/1148)) only reads (`help`, `pos`, `state`) and isn't
  merged yet. The target arrow comes instead.
- **Live position waits** until #1148 is merged (owner, 2026-12-15). It stays on `feature/live-position`; everything
  else is built on `feature/issue-15`, branched from `main` (v1.9.1).

## What can be ported

"Checked" = counted in the owner's 1.4.3 game files on 2026-12-15, with a throwaway script.

| BotW feature | TotK | Basis |
|---|---|---|
| Full-detail map (3000 px tiles) | **Already there** | PR #5. Zoom stops at 4, BotW's at 5: raising it is optional |
| Place names, stacked markers, portable mode, mini map, spoiler-free mode | **Already there** | v1.7 to v1.9 |
| Stables, memories | **Already there** | Stables are locations; TotK's memories are the Dragon's Tears layer |
| Region, lake, mountain and small area names | **Yes** | Checked: 485 map labels aren't shown today (440 small spots, 16 districts, 29 shops). All 841 labels have a visit flag |
| Chest hints | **Yes** | Checked: up to 550 of 1,347 chests: 156 in a cave, 142 probably buried, 169 tied to enemies, 31 in ice, 12 in sludge, 9 under sand, and a few more |
| Shrine hints | **Partly** | Checked: 18 of 31 shrine quests end within 60 m of a shrine, and 29 shrines are in a cave. The other 13 quests need another link |
| Hinox weapons | **Yes** | Checked: 67 of 69 list them (`DAC_ElementActorName_0..2`) |
| Dragons and routes | **Yes** | Checked: 4 dragons with their rails. Parts they drop: not checked |
| Cooking pots | **Yes** | Checked: 170 placed |
| Goddess Statues, Malanya | **Yes** | Checked: about 17 statue sites (which ones take prayers needs a look in game); Malanya has its own flag (`IsAppear_HorseGod`) |
| Moving-light Korok loops | **Yes, 34 of 38** | Checked: no direct link as in BotW, but a guide rail within 15 m of 34 of them |
| My markers (also from other devices) | **Yes** | App only |
| Rebuild map data button, VPN fix for the phone view, reading saves only when they change | **Yes** | App only |
| Target arrow | **Yes** | From the last save now; live later |
| ▶ Play button | **Optional** | Recomp's F1 menu will keep its own switch, so it's only a shortcut |
| Teleport | **Blocked** | Needs a command in TotK Recomp that moves Link |
| Hidden quest goals | **Skip** | Only 47 of 694 quest steps have no pin, and the ones looked at are mini-game results and the final battle |
| Zora monuments, Tech Labs | **Skip** | BotW content |

## Steps

In this order, on `feature/issue-15`. Size: S / M / L.

### 1. Names, hints and layers: the core of #15 (L)
One `DATA_VERSION` bump (7 to 8) for all of it, so users rebuild once.
1. **Done (2026-12-16). Area names:** districts from far out, small spots only close in. Text only, not new things to collect, or
   everyone's completion would drop. Surface labels have height 0, so take the layer from the field and
   `LocationArea`, not from the height.
2. **Done (2026-12-16). Hints in popups:** chests, shrines, Hinox weapons. Spoiler-free mode hides them all.
3. **Services layer:** cooking pots, Goddess Statues, Malanya. Off by default.
4. **Dragons:** the routes cross the surface, sky and Depths, so draw each part on its own layer. The Light Dragon
   has three routes, switched by save flags: show the one in use.
5. **Moving-light loops** for the 34 Koroks.
- **Done when:** 10 of each kind are checked in game or on a known map, and zooming stays as smooth as v1.9.1.

### 2. My markers (M)
- Port `usermarkers.py` with its tests, plus the form, legend switch and search.
- New for TotK: each marker keeps its **layer** (sky / surface / Depths). BotW has only one.
- Editing from other devices stays off by default, and that is the only request they may send.

### 3. Target arrow (M)
- *Set as target* in popups and on right-click; dashed line, distance and height.
- Works from where Link last saved, so the direction is a map direction (north up). A target on another layer says
  which one. Turning with Link comes with the live position.
- Instead of teleport: the popup names the **nearest fast-travel point you've unlocked** (shrine, tower or lightroot).
  This is new, not in the BotW app; drop it if you'd rather stay with a plain port.

### 4. Small ports (S)
VPN fix, *Rebuild map data*, reading saves only when they change. Independent: can ship any time, even first.

### Todo: live position (M, waits for #1148)
- Done 2026-12-16: merged with v1.9.1, the mini map follows live, tested with a #1148 build, branch pushed.
- Make the target arrow follow the live position. Recomp reports the way **Link** faces, not the
  camera, so "up" on the arrow will mean ahead of Link.
- Add the new texts to every file in `web/i18n/`; the branch only has English.
- **Watch:** inside a shrine the position is the shrine's own, so Link would show in the wrong place. eUnisk's
  shrine handling covers this, but only with their bridge (`x-scene`). See "Upstream".
- eUnisk builds on this branch: their PRs go into `feature/live-position`, not `main`.

### Later: the tooling
uv, Ruff, ty, the `src/` layout and semantic-release help us, not players, and moving every file would break eUnisk's
PRs. Do it after those are merged. Until then, only add pytest for the new modules.

## Releases

| Version | Contains | Waits for |
|---|---|---|
| v1.10.0 | Steps 1 and 4 | nothing |
| v1.11.0 | Steps 2 and 3 | nothing |
| later | Live position | a Recomp release with #1148 |

## Upstream (TotK Recomp)

1. **Get #1148 merged first, unchanged.** It was recommended for the next release again on 15 Dec. Adding a command
   now would restart the review.
2. **Then a small read-only follow-up:** add the scene (`MainField` or the shrine) to `pos`, which fixes the shrine
   problem for everyone. The camera direction would also let the arrow work as in BotW.
3. **Teleport last, as its own issue.** #1147 and #1148 promise that the socket only reads, so a command that moves
   Link is a new decision for the maintainers. It would need its own switch, off by default, and has to wait for the
   ground to load. If they accept it, the app side is small.

Not an option: moving Link by writing to the game's memory from the app (issue #6 rules out memory access in the app).

## Draft reply for #15 (not posted)

> Thanks! Yes, most of it is coming to the TotK map too: area names, hints for chests and shrines, the dragons'
> routes, cooking pots and Goddess Statues, your own markers, and a target arrow.
>
> Teleport has to wait. The BotW version uses a command built into Savage Wind, and TotK Recomp has nothing like it
> yet. If it gets one, I'll add it here.

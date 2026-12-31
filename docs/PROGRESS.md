# Progress log

Where the project stands, what was learned along the way, and what's next. Update it with each stage.

## v1.11.0: live position (2026-12-31)

- **Release check** (local Windows build): started in the folder of a v1.10.1 exe (portable, copies of saves). Settings
  kept, nothing rebuilt (`DATA_VERSION` stays 8), `/api/progress` byte for byte the same. The pictures for a save with
  3 towers took 22 s; with the Depths' grid 31 to 34 s, but with another game running on the PC. 52 MB. Live position against a stand-in socket: only `help` and `pos` sent. No page errors.
  154 tests passed, 1 skipped (Linux only). README screenshots are from the build before the Depths were added.

- Link's arrow follows him while you play: `server.LiveGame` asks TotK Recomp's control socket (`pos` on
  `127.0.0.1:7777`) four times a second while a page wants it, `/api/live` passes it on, and `web/app.js` moves and
  turns the arrow. Without an answer the map shows the last save, as before. The mini map follows live too.
- The socket is our own PR to TotK Recomp ([#1148](https://github.com/valentderah/totk-pc-recomp/pull/1148)), merged into
  its `dev` on 2026-12-29 (`490d1ab6`) and released in 0.6.0 (2026-12-31), the oldest version players can use.
- Players turn it on with F1, *Game* tab, *Connection for map apps*. The hint in Settings uses that switch's exact name
  in each language (`runtime/ui_text/<lang>.inc` there).
- Known limit: inside a shrine the position is the shrine's own, and the socket can't say so. With `x-scene`
  (totk-live-bridge) Link is shown at the entrance (PR #18 by eUnisk).
- While a save loads, the game accepts connections but may not answer for seconds. The last status then stands (a
  position for up to 30 s, `LIVE_BUSY_S`), so the arrow doesn't jump to the last save and back. Checked with 0.6.0.
- A guide card shows the two steps until it was closed or the connection worked once (`liveGuide` in the prefs). The chip
  beside the Link button says *Live* or *Not live* and opens the card again. Phones get no card, and the chip only while
  live. The panel's line about the save no longer starts with *Live*, which now means the game's position.
- `tests/test_live.py`: the replies as `docs/control.md` has them, and the poller against a stand-in for the game.

## v1.11.0: unexplored regions as the game's blueprint (issue #21, 2026-12-24)

A switch under *Map view* at the top of the legend, off by default, as in botw-progress (its PR 21). `towerreveal.py`, `GET /api/reveal?slot=`,
`syncReveal()` in `web/app.js`; phones may ask too and keep their own setting.

- **The tiles:** `UI/Map/MainField/<layer>_<col>-<row>_<lod>_<letters>.bntx.zs` has one letter per tower that uncovers the
  tile, T (on) or F (off). Every combination exists at every level for the Surface (G) and the Sky (S); the Depths (U) have
  one version (below). So nothing is masked or blended there: the page loads another file.
- **Which tower a letter is:** the letters are the tile's towers in ascending `TowerNN` order. No game file says where the
  masks `UI/Map/MainFieldOpenMask/G_OpenMask_<NN>` (135 px per tile) belong, so `place()` finds the spot where a mask
  matches the pixels that single letters uncover. Takes 0.4 s, kept in `towers.json`. `S_OpenMask_*` are only island shapes.
- **Leftovers in the files:** tiles 11-5, 11-6, 11-7 and 10-8 also have versions with another number of letters. The one
  with as many letters as towers whose masks cover the tile is right. Tile 2-6 has two stray mask pixels of tower 9.
- **Drawing:** only what a save needs, in processes below normal priority (decoding holds Python's GIL: 71 s in threads,
  24 s in processes for a save without towers; other saves 2 to 6 s, all towers nothing). Kept in
  `assets/tiles/reveal/<built>/`, 147 MB after about 18 different sets of towers. Only a rebuild cleans up: it gives the map
  a new `built`, so the tiles are drawn again and the old folder goes.
- **Also changed:** the server's listen queue is 128 instead of 5 (map tiles were refused, and stayed blank, when the PC was
  busy; v1.10.1 too), and a save read during a rebuild no longer mixes old and new map data (`State._parsed`).
- **Depths** (`depthsreveal.py`, `web/depths.js`; 2026-12-31): the game has one version of each tile and covers what isn't
  lit. Read from its program (1.4.3), the shader `minus_field_map_mask` and the layout `PaAppMapMaskMinus_00`:
  - A Lightroot's radius is the distance to the nearest other one (x/z, 10 km at most) times 0.5 lit or 0.3 unlit, times its
    `PlusMetaballScale` / `MinusMetaballScale` (`MinusFieldMapMaskParam` in `Pack/Bootup`). The 11 extra spots
    (`ExtendArrivalPointList`, 50 m to a unit of `Radius`) uncover once every Lightroot they link to is lit; no quest or flag.
  - The mask is 500 x 400 pixels over x -5000..5000, z -4000..4000; its edge pixels go on outside. Each spot gives
    `1.09 * exp(-k * distance)`, 0.5 at its radius. Uncovered = `3 * (clamp(lit + border - 0.5) - unlit^2)`, `border` growing
    to 0.5 over the last 700 m. A second colour, a faint light around lit Lightroots, tints the grid at the edge.
  - What isn't uncovered: colour (0, 4, 8) with the picture `UI/Map/MainField/Grid_<level>`, one per map tile, on it. The
    layouts' colours are amounts of light, so that's `#002232` on screen: measured on an in-game screenshot of a menu, where
    (255, 252, 198) shows as (254, 252, 227). Mixing is in light too.
  - The page works out the mask (0.15 s, one more Lightroot 4 ms) and paints only the tiles with an edge in them; dark
    ones never load the map's tile. On disk: `depths.json` and the grid, 1.6 MB, whatever the save.
  - **Checked:** the game's own shader, translated and run on the real settings, gives the same mask to 0.00002 with 0, 1, 40
    and 120 Lightroots lit. Every lit one is uncovered, no unlit one, and with all 120 lit the whole mask is.
  - The owner compared it with the game's own map (2026-12-31, a save with one Lightroot lit): it matches.
  - **Not checked in the game:** many Lightroots lit, and the bands in the empty strip outside the mask when ones near the
    border are.
- **Credit:** finding where a mask goes follows hyrule-progress's `towerregions.py`, and the way to the Lightroots' settings
  started from its `depthsmask.py` (both MIT); the notices are in `towerreveal.py` and `depthsreveal.py`.
- **Checked** with the owner's 1.4.3 files: each of the 15 towers alone uncovers its own region on both layers, and the
  tower table agrees with a separate analysis of all 120 tiles. Every zoom step on every layer with no, some and all towers,
  live saves, slot changes, reload, the phone view and the mini map layout. *Rebuild map data* with the setting on: 7 min 2 s,
  no blank tile meanwhile. The packaged exe draws in 8 processes, all gone 3 s after quitting in the middle of it. Moving
  and zooming (headless Edge, no frame limit, 4 runs each): 3.13 ms a frame in v1.10.1, 3.12 with the setting off, 3.09
  with it on.
- **Not checked:** game 1.2.1 (its files aren't unpacked on the test PC), Linux, side by side with the game's own map.

## v1.10.1: small ports from the BotW app (2026-12-17)

- **Phone view with a VPN:** `lanaddr.py` and `winadapters.py` pick the address from the network adapters (a real card
  with a router first, never a tunnel) instead of the outgoing address, which is the VPN's while one carries all
  traffic. `Lan.follow_network` moves to the new address when the network changes (asked with each `/api/lan`).
- **Saves read only when they change:** `filecache.py` keeps each slot's version and play time until the file's time or
  size changes. 6 slots: 27 ms before, 0.4 ms now, on every 4-second poll.
- **Rebuild map data** (Settings, `POST /api/setup/rebuild`): unlike an upgrade it draws the tiles again too
  (`build_tiles(redraw=True)`), replacing each file once it's ready, so the map stays usable. `source.json` goes first,
  so a rebuild cut short is finished on the next start.
- Checked with the owner's 1.4.3 files: a damaged tile was repaired, map and quest data came out identical, 7 min 42 s.
  The setup page still says "about a minute", which was before the 3000 px tiles.
- `uv run --no-project --with pytest --with-requirements requirements.txt python -m pytest tests` runs the tests.

## Status (2026-12-17)

| | |
|---|---|
| Latest release | [v1.10.1](https://github.com/phatnguyen-v1/totk-progress/releases/tag/v1.10.1) (PR #19), phone view with a VPN, *Rebuild map data*, saves read only when they change |
| Previous release | [v1.10.0](https://github.com/phatnguyen-v1/totk-progress/releases/tag/v1.10.0) (PR #16), area names on the map and hints in the popups (first part of issue #15). Checked against the game files and 30 saves, in the browser, and by the owner in the game (every hint tried matched) |
| Release files | v1.10.1: `TotKProgressMap.exe` 24.9 MB, SHA-256 `21927c5bf90415a78108a134815fa32577cdecb1325e2b01783d4963381caa46`; `TotKProgressMap-linux-x86_64` 43.1 MB, SHA-256 `e563d29bb3b8658dae7578b9a9fa744478e1259e454efc459b43c2c88a81fdce`. Both built by CI (Linux start-up smoke test passed); the exe starts with v1.10.0 data and reports 1.10.1 |
| VirusTotal | v1.8.0 not scanned yet. v1.6.0 exe: 2 of 71 (Bkav Pro, SecureAge), every major engine clean |
| Release check | CI: both builds, Linux start-up smoke test. From source against the owner's save: upgrade from v1.7.0 data, Outfits tab, filters, Show on map on the surface and in the Depths. Not yet checked against a save with upgraded armor (the owner's saves are early) |
| Tested on | TotK Recomp v0.3.13 with game 1.2.1, English (USen), saves on `F:`; game 1.4.3 (owner 2026-11-10; a Reddit user with Recomp 0.3.7 + 1.4.3). Linux: CI smoke test only |

### Next up
1. Posted on r/decomps and the TotK Recomp Show and tell (2026-11-10); post a v1.6.0 update there.
2. Still untested: the Linux build on a real desktop / Steam Deck, the Browse… folder picker, a game folder
   outside `<drive>:\Games\TotK`, another Windows user.
3. The interface translations are drafts: corrections from native speakers welcome (`web/i18n/<code>.json`).
4. Later: Hyrule Compendium; BotW (issue #2) is now its own app, [botw-progress](https://github.com/phatnguyen-v1/botw-progress) (v0.1.0, 2026-11-11); SignPath code signing
   once the project is more established.

### Plan: features shared with botw-progress (one PR, one commit per step)
The issues raised on botw-progress (its draft PR #7) apply here too. Each step is done there first, then ported
here, and checked in the app before the next one starts.
1. **Stacked markers**: markers on top of each other (a chest on a Korok's rock, a quest next to a shrine) can't
   all be clicked. A click gathers every marker within ~16 px (map, quest and outfit markers): one alone opens its
   own popup, several open one list with a row each that expands to the details, and the hovered or open row
   lights up its marker. Ported from botw-progress `web/app.js` (`stackable()` / `stackClick()`), `.stack` styles,
   `stack.title` in every `web/i18n/*.json`.
2. **Portable mode** (botw-progress #6): a `portable.txt` next to the exe makes `paths.DATA` the exe's folder.
3. **Place names on the map** (botw-progress #3): place, shrine, lightroot and Skyview Tower names as text under
   their spot, only on their own layer (sky / surface / depths), in tiers by zoom: towns, temples and sky
   archipelagos (`City`, `Dungeon`, `SkyArchipelago`) from -0.75; stables, `SpotBig*` (Great Plateau, the Depths'
   mines and groves) and Skyview Towers from 0.5; shrines, lightroots and `SpotMiddle*` from 1.5; Bargainer
   Statues and Forge Constructs from 2.5; Device Dispensers (all the same name) never; the whole-map view has
   none. `build_mapdata` gives each location its `kind` (the LocationArea category; `DATA_VERSION` 7).
   `renderLabels()`: non-interactive markers in their own pane under the marker pane, plus `declutterLabels()`
   (a name overlapping a bigger one at that zoom is left out, e.g. Lookout Landing's tower and shelter).
   "Place names" in the legend (key `names` in the `off` / `known` prefs, on by default); in spoiler-free mode
   only places visited or found are named. `legend.names` in every `web/i18n/*.json`.
4. **Mini map** (botw-progress #5): in the app window only (`?app=1`), a round button above the phone button
   shrinks the window to 360×360 in the bottom right corner of its screen's work area (above the taskbar), on top
   of the game, with only the map, Link and the zoom buttons (`body.mini`). `POST /api/window {mode: 'mini'|'normal'}`
   → `Ui.set_view` (pywebview `resize` / `move` / `on_top`; the WinForms form's `MinimumSize` goes from 760×520 to
   240×240 through `window.native`, since pywebview 6 can't change `min_size` once open; screens from WinForms
   `Screen.WorkingArea`, else `webview.screens`). It centres on Link's save position and goes to his layer (no
   layer buttons in it); each new save moves it to him again, unless the map was dragged in the last 5 s. Live
   following comes with the live position (`feature/live-position`). Back with the ⤢ button at the top right (or a
   double-click on it) or Esc: the normal size, place and maximized state come back and on-top goes off. The mini
   window's place and size (moved or resized by the user) are kept in the `ui` prefs as `mini` (written by the
   server when going back or closing; a kept place no longer on any screen falls back to the corner). Closing in
   mini mode quits as before. Browser and Linux builds: button hidden.
   Fix F1 (in-game test: mini froze over the game until clicked): an Alt tap reaching the window left the
   WinForms form in system-menu mode, which also stops the WebView2 page; `Ui._menu_guard` (a thread started on
   `shown`) posts `WM_CANCELMODE` when the form is in menu mode but not the foreground window.

Fixes from testing (browser retest, 2026-12-01):
- Look-alike rows in a stacked list (a cave and its Bubbul frog both "Ulria Grotto South Cave", two chests): a
  row whose name repeats in the list gets a grey word after it, `stackQualifiers()` (ported from botw-progress
  `1afc3aa`): the kind when the look-alikes are different kinds (Caves / Bubbul frogs, Quests, Outfits), else the
  note (`stackNote()`: an armor chest's contents, else "at <height> m"), else "#1", "#2". A ? row (spoiler-free)
  has no kind and no note, so it only ever says "#1", "#2". Stacks with two identical rows: 174 → 0 of 406
  (spoiler-free: 392 → 0). `_st.kind` / `_st.note`, `.stack .nq`, `stack.height` in all 12 language files.
- Translations: `setup.portable` was still English in EUfr ("(mode portable)") and EUnl ("(draagbare versie)").
  Every key added on this branch is now in all 12 language files; USfr / USes take them from EUfr / EUes.
- Internal ids shown as names (BotW's DLC shrines): none in TotK. Names in map_data.json that look like ids
  (`Dungeon\d+`, `Obj_`, `Enemy_`, `Npc_`, `Item_`, ... or equal to the internal name / actor / drop): 0 of
  3368 in USen, EUfr, EUde and JPja. No `build_mapdata.py` change, `DATA_VERSION` stays 7.

Already here: Korok puzzle types (`HIDE_TYPES`). Not needed: BotW's voice notes (#4); TotK's memories are the
Dragon's Tears layer.

## Done

### v1.10.0: area names and hints (issue #15, 2026-12-16)
Plan: [PLAN-issue-15.md](PLAN-issue-15.md). `DATA_VERSION` 8. Tests on made-up data: `python -m pytest tests`.

**Area names** (`build_mapdata.area_names` -> `area_names` in map_data.json, 426 names with 522 labels): text only, not in
`DATA_KEYS` and `savefile.CATEGORIES`, so nothing counts them.
- Source: the `LocationArea` categories `District` (8 regions and their 8 skies) and `SpotSmall*` (410: lakes, mountains,
  woods, ruins). It's an index of the placed `LocationMarker` actors: `InstanceID`, `Trans` and `TargetZoomLevel` are
  parallel lists, the same data as the actors' `IsTargetZoomLevel*`. Left out: the 29 shops, labels without text, and the
  17 Bargainer Statues and Forge Constructs that are locations already. The Depths have no others.
- Layer: 481 surface labels have height 0, so the field decides, and height only for the sky (750 and up).
- Several labels per name: one with an empty `TargetZoomLevel` is for every zoom, `Nearest` ones are added (or moved a
  little) on the game's closest zoom, e.g. along a river. Here: regions below zoom 0.5, small spots from 2, `Nearest`
  from 3 (`areaZoom` in app.js). Only the labels of the current zoom are in the page.
- Spoiler-free mode shows them all, as the BotW app does (owner, 2026-12-16). The game couldn't tell which are visited
  anyway: every name has an `IsVisitLocation.<name>` flag, but it's set through placed `LocationArea` actors, and only 4
  of the 426 have one.

**Hints** (`hints.py`; keys and game names in map_data.json, wording in `web/i18n` as `hint.<key>`): rows in the popup while
the thing isn't done, never on a spoiler-free ?. 528 of the 1,347 chests have one (a hint, a cave or both).
- Chests, from the links into them: `FrozenInIce` (31), `StuckInSludge` (12), `BuriedInSandPile` (9), `ActorHold` from a
  Flux Construct (11), `ModelBind` from `Vine_End` (12), `StackInfo` = something on top (2 cages, 3 other). `StackInfo` also
  links what only leans next to the chest: 2 more than 1.5 m off are left out.
- Cracked rock (9): 1 has the link `BuriedInCrackObject`, 8 share an AiGroup with a `WallCrack` at their spot.
- Enemies: `TBox_Field_Enemy*` chests are locked until their AiGroup (the logic they share with the camp) reports everyone
  defeated. The hint needs an enemy in that group: 88, plus 73 `_Assassin` (Yiga) and 5 on monsters' carts. 3 `_Assassin`
  chests at Forge Constructs have no group and get no hint.
- Buried (120): `PlacementMotion_MotionType` 2. Their actors have `BuryMotionType: FullBuried` in `PlacementMotionParam`,
  and they sit about half a metre in the ground. Type 1 (22) only means fixed in place.
- Cave (204 chests, 29 shrines): the placement file is in `/Cave/` and starts with the cave's or well's id. 31 chests and 2
  shrines are in one without a name ("In a cave"); buildings and ruins in that folder don't count.
- Shrine quests (31 of 31): for 26, the logic file of the AiGroup with the shrine's entrance (or its crystal) names the quest.
  The nearest shrine would have been wrong for several of them. 5 are by distance: a step's pin within 60 m (4 to 54 m) or
  the quest's event within 40 m (8 m), among the shrines still without a quest.
- Hinox weapons (66 of 69): `DAC_ElementActorName_0..2`. The others: one with a shrine crystal and two in forced fights.
- Speed, all categories on (median, v1.9.1 -> now): a pan step 1.4-8.1 -> 1.7-8.3 ms, a zoom step 10 -> 19 ms when it
  crosses the zoom where the ~400 small area names come or go.
- In the game (owner, 2026-12-16): every hint tried matched. Suggested for it: 5 chests near Lookout Landing (2 buried,
  1 locked by enemies, 1 under a cage, 1 on a cart). The other kinds are only checked against the game files.

### v1.0: progress map (2026-11-09)
- `savefile.py` reads `progress.sav`: (u32 hash, u32 value) table from 0x28 to `MetaData.SaveTypeHash`
  (0xa3db7114), then a u64 GUID array. Collectibles are done when their flag is set (shrines and Korok
  friends need `Clear`, lightroots `Open`); Sage's Wills and Addison's signs are done when their GUID is listed.
- Leaflet map with sky / surface / depths layers, filters (missing / done / all), search, Korok paths,
  live refresh every 4 s from the newest save slot.
- Map data and icons came from a third-party download (replaced by game files in v1.2, removed in v1.4).

### v1.0: quests (2026-11-09)
- 253 adventure-log quests from the game's `RSDB/Challenge` table + `Mals/<lang>` messages, read from the
  user's own TotK Recomp `romfs.bin` (`gamefiles.py`: zstd with the game's dictionaries, SARC, MSBT, BYML).
- Status from the save: enum `Step_<quest>` = murmur3 of the current step name (`NotReady` locked,
  `Ready` not started, `Complete` done).
- Prerequisites: `DependFlagName` flags and BoolExp programs from `GameData/GameDataList`, evaluated against
  the save (postfix: 0 GetBool, 10 BoolExp, 1/12 + 2 enum == / >, 3 AND, 4 OR, 5 NOT).
- Quest giver positions (160 exact, 92 approximate), "Queued" for later quests of the same NPC series
  (inferred from adventure-log order: same `Npc_*` giver, consecutive `SortIndex`).

### v1.1: Windows exe with guided setup (2026-11-09)
- `TotKProgressMap.exe` (PyInstaller, no console). Setup page finds TotK Recomp installs, folder picker,
  progress bar; data in `%LOCALAPPDATA%\TotKProgressMap`; single instance; settings (⚙) and Quit.
- Release v1.1.0 published by GitHub Actions on `v*` tags.

### v1.1.x follow-ups (2026-11-09)
- The page says "The app is not running…" instead of "Failed to fetch" when the background app was quit,
  and reconnects on its own (`67797a6`).

## v1.2.0 (released 2026-11-09): map built from the user's own game files (`cfebb32`)

Goal: no third-party download for TotK Recomp users; the repo ships no game-derived files.

| Stage | Status |
|---|---|
| 1. Decode the in-game map tiles and serve them as map layers | done: 720 WebP tiles, 14 MB |
| 2. Own icon set (SVG, `tools/make_icons.py`) | done: 23 icons |
| 3. Shrines, lightroots, caves, wells, chasms, places from the game's indexes | done |
| 4. Korok seeds, bosses, old maps, schematics, Sage's Wills, Addison's signs | done |
| 5. Check against third-party data and real saves | done: every save flag matches (see below) |
| 6. Setup builds everything locally | done (third-party Korok details and fallback map removed in v1.4) |
| 7. Tests, rebuild exe, docs, release | done: v1.2.0 released and checked |

Clean first run of the exe: 42 s, 14.2 MB data, same progress as before (7 Korok seeds, 4 shrines on
the test save). Existing installs rebuild in the background on the first start after updating, and
the old downloaded map images are deleted.

### Map tiles (`maptiles.py`)
- `UI/Map/MainField/<L>_<CC>-<RR>_<LOD>[_<variants>].bntx.zs`; `L`: `G` surface, `S` sky, `U` depths.
- `CC` column 00-11, `RR` row 00-09, 1000 x 1000 world units each (x -6000..6000, z -5000..5000).
- LOD `00` 3000 px (ASTC 12x12), `01` 840 px, `02` 300 px, `03` 135 px, `04` 27 px (ASTC 8x8), sRGB.
- Variants: one letter per map region, `T` revealed / `F` blueprint grid; `_A` / `_B` world-state
  variants (`A` used). Pick: most `T`, then `A`.
- BNTX, Tegra block-linear (block height `BRTI+0x34 & 7`), deswizzled in Python, ASTC decoded with
  `texture2ddecoder` (MIT), saved as WebP q80 with Pillow (PNG was 147 MB). Levels `02` (zoomed out)
  and `01` (zoomed in) as a Leaflet tile layer (`tileSize` 125 in the app's 1500 px space, rows offset
  by one tile because z starts at -5000). Outer depths tiles are genuinely black.

### Map data (`build_mapdata.py`)
Save flags are murmur3 of a name; per-object ones use the 64-bit placement instance ID:

| What | Source in the game files | Save flag |
|---|---|---|
| Shrines | `LocationArea` `Shrine` | `DungeonState.<DungeonNNN>` = Clear |
| Lightroots | MinusField `LocationArea` `CheckPoint` | `ArrivalPointState.<CheckPointNNN>` = Open |
| Caves / wells / chasms | `LocationArea` `CaveEntrance{Normal,Well,Special}` (one marker per entrance) | `IsVisitLocation.<name>` |
| Bubbul frogs | `CaveMarkerInfo` of a cave | `IsGetCaveMasterMedal.<cave>` |
| Places | `LocationArea` City, Stable, SkyArchipelago, DragonTears, Dungeon, SpotBig*, SpotMiddle* | `IsVisitLocation.<name>` |
| Device dispensers | `Banc/<Field>/RecycleBox` | `RecycleBoxData.<id>.IsVisit` |
| Korok seeds / friends | `Banc/MainField/HiddenKorok` (`HiddenKorok`, `CarryKorok`) | `IsAppearKorok.<id>` / `KorokCarryProgress.<id>` = Clear |
| Bosses | placed `Enemy_{Giant,Golem,Sandworm,Zonau,Mogurudo,Drake}*` whose flag exists | `IsDefeatBossEnemy.<id>` |
| Sage's Wills | chests with `Drop__DropActor: Obj_SageWill` | chest ID in the save's GUID array |
| Old maps | chests dropping `Obj_TreasureMap_NN`; `RSDB/PouchActorInfo` `TreasureMapContent` | `IsFindTreasureMap.<armor>` |
| Yiga schematics | chests dropping `Obj_AutoBuilderDraftAssassin_NN` | `ReadyMadeAutoBuilderDraft.<item>.IsOwned` |
| Schema stones | given by events: small table of which lab, position from `LocationArea` | same as above |
| Addison's signs | placed `Npc_CraftSignboard001` | sign ID in the GUID array |

Placement read from `Banc/{MainField,MinusField}/<A-J>-<1-8>_{Static,Dynamic}`, `Sky/`, `Cave/`,
`DeepHole/`, `LargeDungeon/`, `Castle/` (946 files, ~554k actors, ~7 s). Not from `Merged/`.

Compared with third-party data by save flag: identical for all categories; places 347 (the ones missing
are Bargainer Statues, Great Fairies, forge constructs etc. without an index), Bubbul frogs 146 of 147.

Bonus for later: `Drop__DropActor` gives the contents of all 1,341 field chests.

## v1.2.1 (released 2026-11-09): in-game icons (`build_icons.py`)

Markers now use the game's own icons, taken from the user's files at setup (0.5 s, 22 PNGs, 96 px, in
`assets/gameicons/`); existing installs build them on the next start. `web/icons/*.svg` stay as the
fallback (and for Addison's signs, which have no icon in the game).

| Icon | Source |
|---|---|
| Korok seeds / friends, caves, wells, chasms, locations | map UI glyphs `MapIconKorok^w`, `MapIconKorok_x2^w`, `MapIconCave{M,S,L}_72x72^w`, `MapIconBuildingVillage_58x58^w` |
| Shrines, lightroots, sky / surface / depths tabs | one-channel masks `MapIconDungeon_L_FrameIcon^s`, `MapIconArrivalPoint_L_FrameIcon^s`, `MapTabIcon_{Sky,Ground,Cave}^s`, coloured here (the game colours them in its layouts) |
| Bubbul frogs, Sage's Wills, old maps, schema stones, Yiga schematics | item icons `UI/Tex/Icon/{CaveMasterMedal,Obj_SageWill,Obj_TreasureMap_00,Obj_AutoBuilderDraft_00,Obj_AutoBuilderDraftAssassin_00}` |
| Bosses | compendium pictures `UI/Tex/PictureBook/Enemy_{Giant,Golem,Mogurudo,Zonau_BlockMaster}_Middle_Icon`, `Enemy_Sandworm_Icon`, `Enemy_Drake_Fire_Icon`, cut to a circle |

Map UI icons live in `UI/LayoutArchive/Common.Product.110.Nin_NX_NVN.blarc.zs` (SARC) ->
`timg/__Combined.bntx` (1,231 textures). Texture name at `BRTI+0x60` (pointer to u16 length + text).
Formats seen: `0x2d06` ASTC 4x4 sRGB (`^w` white glyphs), `0x1d01` BC4 (`^s` masks, value = coverage),
plus BC5/BC1/BC3/BC7; `maptiles.decode_texture` handles all of them.

## v1.9.0 (2026-12-01): stacked markers, portable mode, place names, mini map

- Armor chests count as opened once Link has their armor (`IsGet.<armor>`): some saves miss opened armor
  chests from the GUID list (#9, PR #10).
- From botw-progress's open issues (PR #11; details in "Plan: features shared with botw-progress" above):
  stacked markers (with qualifiers for look-alike rows), portable mode (`portable.txt`), place names per layer
  (DATA_VERSION 7), and the mini map (centres on the save position and switches layer; F1 fix: an Alt tap no
  longer freezes it). `setup.portable` and `stack.height` in every language.

## v1.8.0 (released 2026-11-13): Outfits tab, map tiles as image/webp

- Outfits tab, ported from the BotW app (`build_outfits.py` -> `assets/outfits.json` + `outfiticons/`):
  135 pieces in 52 sets. Pieces: `RSDB/PouchActorInfo` rows with `PouchCategory: Armor`, minus upgrades
  (`ArmorNextRankActor` targets), `_B` hood-down variants and pieces without a name. Set:
  `ArmorParam.SeriesName` in the actor pack (no text in the game, so `SETS` names them in English; pieces
  without a series are grouped by `GROUPS`). Upgrade cost: the pack's `GameParameterTable` ->
  `EnhancementMaterial` (Items + Price) of the level below. Some materials are named, and kept in the
  inventory, as the picked-up actor (`Item_Plant_O` -> `Item_PlantGet_O`, `Animal_Fish_M` -> `Item_FishGet_M`).
- Where to get it: `Component/ShopParam` `GoodsList` in 11 shopkeepers' and the Bargainer statues' packs
  (`Currency: MinusRupee` = poes, price = BuyingPrice + PriceOffset; `ReleaseRequirements.IsCheckGetFlag` =
  sold once you've found it, `ReleaseGameData` = stocked later), and the armor chests (`build_mapdata`
  now keeps each chest's `drop`, and passes the shopkeepers' positions on so the placement data is read
  once). Only Zora Armor and Lightning Helm (quest rewards) have no source in the files.
- Save: `IsGet.<actor>` per piece and level; `Pouch.Armor.Content.Name` (64-byte strings) and
  `Pouch.Material.Content.Name` / `.StockNum` (u32 count, then the items). DATA_VERSION 6.
- Map tiles are sent as `image/webp` (PR #4 by eUnisk): `mimetypes` asks the Windows registry, which often
  has no `.webp`, and download managers such as IDM took the tiles for file downloads.

## v1.7.0 (released 2026-11-11): spoiler-free mode, update notice

- Spoiler-free mode (`mystery` pref, legend checkbox): everything not done and not found is a "?" with no
  name, contents or route; one filter for all of them (`undiscovered` in the `off` list), the category
  filters only apply to found things, and a ? never matches the map search. The ? markers are canvas
  circles (`UnkMarker`): HTML markers for ~2,650 surface items cost ~28 ms per zoom step, canvas ~9 ms
  (default view ~6 ms).
- Update check (`server.Updates`): GitHub `releases/latest` at start and every 12 h, compared by version
  number; a notice with the release link, hidden per version (`updateSkip` pref); off with `update_check`
  in config.json (Settings -> Updates). Uses certifi: Python 3.12's view of the Windows certificate
  store failed on api.github.com ("unable to get issuer certificate") on the owner's PC.
- Local builds now run on Python 3.12 (same as CI); the exe is ~23.6 MB because numpy isn't installed
  there (never used; PyInstaller picked it up via Pillow on 3.13).

## v1.6.0 (released 2026-11-10): chests, more collectibles, all languages, Linux

- New layers from the placement data, each checked against the owner's save: armor chests (85) and all other
  treasure chests (1,177, off by default) named by `Drop__DropActor` (PouchContent names), opened = chest GUID
  in the save's GUID list; Dragon's Tears (12, `Complete_DragonTearsNN`, at the `FldObj_DragonTears_01` actor);
  Skyview Towers (15, `IsOpenCannon.TowerNN`); Great Fairies (4, `IsAppear_DressFairy_NN`); Lynels (34,
  locations only: their per-actor flags are Bool64bitKey with a Blood Moon reset type, 88 vs 80 for chests).
  Flag names found in the game's event flows (`DragonMemoryCommonFlow`, `LaunchPlayer`, `Npc_DressFairy_*`).
- Shrines at `DungeonState` `Open` / `Enter` (enum names are in GameDataList `RawValues`) get a "found, not
  completed" badge. Locations 366 -> 354 (the Dragon's Tears geoglyphs moved to their own layer).
- Layers added after a legend was saved start with their defaults (`known` pref), so nobody suddenly gets
  1,200 chest markers. `DATA_VERSION` 5, icon set 3 (game icons for all new layers).
- Languages: `gamelang.py` maps TotK Recomp's `totk.ini` `[language] lang` (or the Windows locale) to the
  game's 15 `Mals/<code>` languages; ⚙ can override it. Map data and quests are built in that language
  (`source.json` records it; a change rebuilds names and quests in about 10 s). The interface is translated
  to match (`web/i18n/<code>.json` merged over `USen.json`; regional variants inherit, e.g. `USfr` over `EUfr`).
- Linux build (`build_linux.sh`, single binary, map in the browser), built and smoke-tested in CI on
  ubuntu-22.04 (glibc 2.35+).

## v1.5.2 (released 2026-11-09): smoother zooming

- Map lag measured (zoom fps, all 1,770 markers on): tiles alone 100 fps; default 8 categories 92;
  everything 11; everything with small vector icons instead of the 96 px game icons also 11 (icon size
  isn't the cause); everything without per-marker effects 28. Removed the per-marker scale transition
  and the drop-shadow / grayscale filters (`.mk img`): everything now 30 fps, default 97. Done markers
  are faded (opacity .5) with the ✓ badge. Next step if needed: draw markers on one canvas.

## v1.5.1 (released 2026-11-09): phone fixes

- Phones start with their own, smaller legend (shrines, lightroots, caves, Bubbul frogs: `CATS[].phone`)
  and keep their settings under `totkp.phone.*` in their browser, so an older stored setting in that
  browser can't carry over.
- Small screens: the open side panel covered the ☰ button, so it couldn't be closed. Now a × in the
  panel header, a dimmed strip over the map that closes it on tap, and Esc.

## v1.5.0 (released 2026-11-09)

- Sky map: two tiles (5-6, 9-4) were brown squares. Their names have three suffix parts (`_T_A_A`), the
  old pattern only understood two, so the picker fell back to `_T_A`: a transparent overlay (islands
  only). `pick_variants` now reads any number of parts and prefers the most parts (complete tile), then
  the most T, then A. `maptiles.TILES_VERSION` (2) in `tiles/meta.json`: older tiles are deleted and
  redrawn on the next start (the resume-skip only applies within one version). Tile URLs carry
  `?v=<built>` so browsers and the app window don't keep the cached old tiles (served with a 1-day cache).
- Legend starts with 8 categories on (`CATS[].on`: shrines, lightroots, caves, Bubbul frogs, Sage's Wills,
  old maps, schema stones, Yiga schematics; ~455 markers instead of ~2,000).
- View settings (legend, filters, layer, tab, slot, quest options) are saved in `config.json` as `ui`
  (`GET/POST /api/prefs`, read synchronously at page start; localStorage only as fallback), so they survive
  restarts and port changes and are shared by the app window and the browser. Pending changes are sent
  on `pagehide`.
- *Open on your phone* (⚙): a second listener on the LAN address (`server.Lan`, same port, `lan_ip()` =
  the default-route interface), handler with `remote=True`: GET only for the page, assets, data,
  `/api/ping|setup|slots|progress|prefs` (setup without paths, slots without the save folder, prefs `{}`);
  every POST 403. Page: `REMOTE` hides ⚙, keeps its own view settings. QR as inline SVG from `segno`
  (BSD, pure Python). On/off saved as `lan` in `config.json`, restarted with the app. Phones: zoom buttons
  hidden under 760 px (pinch zoom), so the panel button is reachable.
- TotK Recomp ([valentderah/totk-pc-recomp](https://github.com/valentderah/totk-pc-recomp)) linked in the README (intro, requirements),
  the setup screen and the release notes.
- Floating phone button (bottom right, PC only) opens a popup with the same-network note, *Turn on* /
  *Turn off*, the QR code and the address; a green dot on the button while it's on. Settings shows the
  same (one `renderLan` for both).

- `send_file` no longer compares `resolve()`d paths: started from a packaged app (e.g. the Claude desktop
  app) AppData is redirected to `AppData\Local\Packages\<app>\LocalCache`, `resolve()` returned that
  path, and every asset answered 404. Now: absolute (not resolved) path inside the web or data folder and
  no `..` part. Traversal attempts (`..`, encoded, absolute paths) checked: 404.
- README screenshots (`docs/screenshots/*.webp`, taken with headless Edge from the running app) and
  release notes with an FAQ for v1.4.0.

## v1.4.0 (released 2026-11-09)

### Settings dialog

- ⚙ *Save* with the same, already set up folder now just closes (it used to rerun the whole setup).
  The dialog is titled *Settings* when opened from ⚙.
- An icon style option (game icons / the app's own) was tried and removed: extracting the game icons
  takes ~0.5 s of a ~45 s setup, so it saved nothing. The app's SVGs are only a fallback.

### Everything from the game files, no downloads

- Removed all third-party data: `fetch_assets.py` (fallback map download and the Korok puzzle details
  merge) is gone; setup needs TotK Recomp's game files (folders with only saves are refused with a
  message).
- Places with no LocationArea entry come from map labels: `LocationMarker` actors (`Dynamic.Location`)
  with an `IsVisitLocation.<name>` flag: 7 Bargainer Statues, 11 Forge Constructs, the Smithing
  Construct (`MARKER_PLACES`). 366 places now. 637 more labels have visit flags (lakes, hills, beaches,
  ...): candidates for an optional "landmarks" layer (field labels have y = 0, so sky/depths need care).
- Bubbul frogs: 146 from `CaveMarkerInfo` (the cave's map marker) plus the frog in the Ancient Zora
  Waterworks (`ZoraZonauTerminal`), which has no cave marker: taken from the `Enemy_CaveMaster_*` actor,
  whose `Dynamic.LocationName` names its place (147 frogs, one per place). 147 now.
- Checked with a 100% save (an edited one: it sets the Bubbul flag on every cave, well and chasm, so
  it can't identify frogs by itself): every category reads complete except 1 Sage's Will and 1 old map,
  which that save lacks; our counts (20, 31) match the game's totals and all entries are unique.
- Addison's signs have no icon in the game; they keep the app's drawn icon.
- Korok puzzle types from the game: the Korok actor's `Dynamic.HideType` (no HideType = under a lift
  rock; 10 = acorn, "in a hole" when an `Obj_KorokPotFixedVine` is within 30 m). Names are this
  project's own (`build_mapdata.HIDE_TYPES`).
- Routes from the game: flower trails = `Obj_Plant_Korok_A_01` grouped (< 60 m apart), ordered from
  `TrackingFlowerType` 1 by nearest neighbour, matched to the Korok by the last flower (type 2);
  races = nearest `FldObj_KorokStartingBlock_A_01` to the Korok; landing targets = start block to nearest
  `FldObj_KorokGoalBlock_A_02`; Korok friends = `KorokCarryPassenger_Pair` -> linked
  `KorokCarry_Destination`. Checked against the old merged data: all 800 types, all 107 seed routes and
  100 friend routes agree (flower order sometimes differs; ours walks the trail in order).
- `server.DATA_VERSION` (4) in `source.json`: older installs rebuild the map data on start (tiles kept).

### Map tiles fix

- Parts of the map went black at some zoom levels (e.g. 1.25). The two tile layers switched with their
  `minZoom`/`maxZoom`, which Leaflet checks against the *rounded* zoom, so with quarter-step zooms both
  could be off. Now the 300 px layer always stays and the 840 px layer is added on top from zoom 1.25
  (`DETAIL_ZOOM`, on `zoomend` and layer change). Checked: full coverage at every zoom -1.5..3, with the
  mouse wheel and when switching layers zoomed in, at 1850 x 1000.

## v1.3.0 (released 2026-11-09): app window, Link's position, app icon

- App icon: this project's own drawing (folded map, dotted trail, gold pin), `tools/make_app_icon.py` ->
  `app.ico` (exe, `--icon`; pywebview uses the exe's icon for the window and taskbar) and
  `web/app-icon.png` (browser tab).

- The exe shows the map in its own window (pywebview + Edge WebView2, `server.run_window`), opened at
  `/?app=1`; closing the window stops the app. The HTTP server runs on a background thread.
- Second launch: `POST /api/focus` brings the running window to the front (falls back to opening the
  browser). `/api/ping` reports `mode` (`window` / `browser`).
- In the window the page hides *Quit app* and shows *Open in browser* (`POST /api/open-browser`).
- Fallback: no pywebview or no WebView2 runtime -> the browser as before, with *Quit app*.
  `--browser` forces it, `--no-browser` runs the server only. WebView2 data (localStorage) in
  `<data>/webview`.
- Link's position at the last save: Vector3 `PlayerStatus.SavePos` (table value = offset of 3 floats),
  `savefile.player_position`, returned as `player` by `/api/progress`. Shown as the game's player arrow
  (`Nt_MapPlayerIconNew_00^s`, yellow) on Link's layer, plus a **Link** button that flies there. The save
  doesn't seem to store which way Link faces, so the arrow always points up.
- Icons: `build_icons.VERSION` (now 2) in `meta.json`; the app rebuilds icons when it changes. Glyphs
  are cropped to their visible part and scaled up as well as down (some are ~25 px in their texture).
  Icon URLs carry `?v=<built>` so browsers don't show stale cached icons after a rebuild.

## Ideas for later
- "What changed since last save" feed, You-are-here (`PlayerStatus.SavePos`), nearest missing items.
- Hyrule Compendium, armor upgrades (treasure chests with contents: done in v1.6.0).
- Emulator support: detect Ryujinx / yuzu-fork save folders, read quests from a dumped RomFS.
- Phone as second screen (`--host 0.0.0.0`).

# TotK Progress Map

[![Sponsor](https://img.shields.io/badge/Sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/phatnguyen-v1)

![The map: what's still missing around Link's last save, with Korok puzzle routes](docs/screenshots/map.webp)

A companion app for [TotK Recomp](https://github.com/valentderah/totk-pc-recomp), the native PC port of *Tears of the Kingdom*.
It reads your save and shows what you have and haven't
found on the map: Korok seeds (with their puzzle paths), shrines (including ones you found but haven't
finished), lightroots, caves, Bubbul frogs, wells, chasms, locations, Skyview Towers, Great Fairies,
bosses, Lynels, Sage's Wills, old maps, Addison's signs, schema stones, Yiga schematics, Dragon's Tears,
armor chests and every other treasure chest (with what's inside), on the sky, surface and depths layers. A yellow arrow marks where Link was when the
game last saved; the **Link** button at the top jumps there.

The **Quests** tab lists all 253 adventure-log quests (Main Quests, Side Adventures, Side Quests,
Shrine Quests) with their status (in progress, not started, locked, done), the quest giver and
region, and the adventure log text of the step you're on. "Show on map" jumps to the current
step's destination, and active quest targets can be shown on the map (gold).

For quests you haven't started, "Where to start quests" puts a blue **!** where the quest giver
stands (160 quests; NPCs may walk around during the day) or, when the game data doesn't place the
giver, a lighter **!** at the quest's first destination (92 quests, approximate).

Status meanings: **Locked** = the game hasn't unlocked it yet; the app evaluates the quest's
prerequisite from the game data against your save and names the quests it waits on. **Not started**
= unlocked; talk to the quest giver to begin. Some givers only appear after story events, which
the quest data doesn't describe, so "not started" isn't a guarantee the giver is there yet.
**Queued** = unlocked in the save, but the same character hands out the previous quest of the
series first (e.g. Hoz: Bring Peace to Hyrule Field! before ... to Necluda!). The game decides that
in dialogue scripts; the app infers series from quests by the same NPC that are next to each other
in the adventure log (36 quests). Letters, statues and the Mysterious Voice aren't series.

| Quests tab | The whole map |
|---|---|
| ![Quests tab with the current step of a quest](docs/screenshots/quests.webp) | ![Zoomed out: everything still missing on the surface](docs/screenshots/overview.webp) |

The **Outfits** tab lists every armor piece (135, in 52 sets) with its picture: whether you have it
and at which upgrade level, the Great Fairy upgrade materials and rupees with how many of each you
carry, and where to get it: the shop and its price (rupees, or poes at the Bargainer statues), or the
treasure chest. "Show on map" marks the shop or chest. Filters: Missing, Have, Upgrade (have it, not
fully upgraded), All.

**Spoiler-free mode** (under *Map view* at the top of the map legend) shows everything you haven't found
yet as a plain **?**: no name, no chest contents, no Korok puzzle. Things you've found keep their
icons. All the **?** markers share one *Undiscovered* filter, so the filters can't give away what each one is.

**Unexplored regions as on the game's own map** (*Unexplored regions* under *Map view*, off by default): regions of the Surface and
the Sky whose Skyview Tower the save you're viewing hasn't activated look as they do on the game's own map before you get
there, and the Depths are dark except around the Lightroots it has lit. Activate a tower or light a Lightroot, and its
area appears once the game has saved. Markers, names and search stay as they are, and each phone or tablet has its
own setting. The app draws the pictures from your game files the first time a save needs them: a few seconds, or up to
about half a minute for a save without any towers. They are kept, usually 50 to 150 MB, until *Rebuild map data* replaces
them.

![Unexplored regions as the game's blueprint, with three towers activated](docs/screenshots/unexplored.webp)

**Place names** show as you zoom in (the biggest places first, then Skyview Towers, shrines and Lightroots,
then smaller places), on the layer you're looking at (sky, surface or Depths), hide where they would overlap, and can be
turned off in the legend. The regions show on the zoomed-out map, and the game map's lakes, rivers, mountains, woods and
ruins close in, in spoiler-free mode too. Where markers sit on top of each other (a cave and its Bubbul frog, a chest on
a Korok's rock), a click opens one list of all of them.

**Hints** in the popups of what you still miss: how a chest is hidden (in ice, sludge or sand, buried, hanging from a
vine, held by a Flux Construct, locked until its enemies are beaten…), the cave or well a chest or shrine is in, the quest
that opens a shrine, and the weapons a Hinox carries. An undiscovered **?** never shows any.

**Mini map:** in the app window, the mini map button (bottom right of the map, next to the phone button) turns
the window into a small map that stays on top of the game (bottom right of the screen, 360×360; move and resize
it, and it keeps its place). It centres on where Link last saved and switches to his layer. ⤢ or Esc goes back to
the full window.

It re-reads the save every few seconds, so the map updates on its own whenever the game saves.
It only ever reads your game and save files; it never writes to them.

Playing *Breath of the Wild* too? Its sister app, [BotW Progress Map](https://github.com/phatnguyen-v1/botw-progress),
does the same for [Savage Wind Recomp](https://github.com/Revivedx/SavageWindRecomp), the native PC port of BotW.

## Get started

You need [TotK Recomp](https://github.com/valentderah/totk-pc-recomp) installed with your game files (tested with game
versions 1.2.1 and 1.4.3). The app builds its map, collectibles and quests from those files.

1. Download `TotKProgressMap.exe` from [Releases](../../releases/latest) and put it anywhere.
2. Double-click it. The app window opens with the setup page (Windows may say the app is unrecognized:
   *More info* → *Run anyway*; the exe isn't code-signed).
3. Pick your TotK Recomp folder (the one with `totk.exe`). The app looks on your drives and usually
   finds it; otherwise click **Browse…**. It tells you if the folder has game files and saves.
4. Click **Set up**. It draws the map and finds every shrine, Korok, cave, boss and quest in your own
   game files (about a minute). Then the map opens with your progress.

Close the window to stop the app; opening the exe again while it runs brings the window to the front.
**⚙** at the top of the panel changes the game folder and has *Open in browser*, to show the same map
in your web browser too.

### Linux

For TotK Recomp's Linux build (also on a Steam Deck, in Desktop Mode). Needs glibc 2.35 or later
(Ubuntu 22.04, Debian 12, Fedora 36, SteamOS 3).

1. Download `TotKProgressMap-linux-x86_64` from [Releases](../../releases/latest) and put it anywhere.
2. Make it executable and start it: `chmod +x TotKProgressMap-linux-x86_64`, then
   `./TotKProgressMap-linux-x86_64` (or double-click it in your file manager).
3. The setup page opens in your web browser. Pick your TotK Recomp folder (the one with `totk`) and click
   **Set up**, as on Windows. The app finds the folder TotK Recomp's setup installed to; **Browse…** uses
   your desktop's folder window (`zenity` or `kdialog`).

On Linux the map is a tab in your browser instead of an app window: stop the app with **⚙** → *Quit app*;
starting it again while it runs opens the tab again. Settings and data are kept in
`~/.local/share/TotKProgressMap` (`$XDG_DATA_HOME`), with `app.log` when it wasn't started from a terminal.
For phones, allow the app's port (8787) in your firewall if you use one.

**On your phone:** click the phone button at the bottom right of the map, *Turn on*, and scan the QR
code (also in ⚙). Only phones and tablets on the **same Wi-Fi or network** as your PC can open it (not
over mobile data). They get the same map, read-only: they can't change settings or anything on your PC (Windows
may ask once to allow the app on private networks). It stays on until you turn it off. A VPN on your PC doesn't get
in the way: the address shown is the one on your own network.

**Rebuild map data** (**⚙** → *2. Map and quest data*) builds the map, names, quests and outfits again from your game
files, for example after they changed or if the map looks damaged. It takes about 5 to 10 minutes; the map keeps
working meanwhile.

The map starts with a few categories (shrines, lightroots, caves, Bubbul frogs, towers, Great Fairies,
collectibles, armor chests) because all ~3,500 markers at once are slow; turn on more in the legend. Your choices (legend, filters, layer,
tab) are saved by the app and kept when you close it.

Place, item and quest names and the quest texts come from your game files, in the language TotK Recomp
is set to (its `totk.ini`). Pick another of the game's 15 languages in **⚙** → *Language*; the app's own
interface switches with it. The interface translations (`web/i18n`) are drafts: corrections are welcome as
pull requests. Game terms in them (Korok seeds, Skyview Towers, quest categories, ...) are taken from the
game's own text where it has one.

The window uses Microsoft Edge WebView2, which comes with Windows 10 and 11;
without it the app uses your browser instead and you stop it with **⚙** → *Quit app*.
Settings and the data built from your game files are kept in `%LOCALAPPDATA%\TotKProgressMap`; delete that folder to reset.

**Portable mode:** to keep everything next to the exe instead (on a USB stick, say), create an empty file named
`portable.txt` next to `TotKProgressMap.exe` (Linux: next to the binary). Settings, the built map data, the log and
the window's browser data then live in that folder, and **⚙** shows the folder with *(portable)*. To keep what you
already have, copy the contents of `%LOCALAPPDATA%\TotKProgressMap` into that folder first. If the folder can't be
written to (e.g. inside `Program Files`), the app ignores `portable.txt` and uses the normal folder (`app.log` says
why).

### Live position

Normally Link's arrow is where the game last saved. The map can also follow him while you play:

1. In TotK Recomp, press **F1** and turn on **Connection for map apps** (**Game** tab, under *Companion apps*).
2. That's all: the map asks the game where Link is and which way he faces, four times a second, and turns the arrow to
   match. *Live* beside the *Link* button says it's connected; click it to see these steps again. **⚙** → *Live
   position* switches it off.

This needs TotK Recomp 0.6.0 or newer. With an older version, the map works from your saves as before.

The connection stays on your PC (`127.0.0.1`, port 7777) and only reads: the app sends `help`, `pos` and, where the
other side has it, `x-scene`, and nothing in the game can be changed through it. For another port, set `control = <port>`
under `[companion apps]` in `totk.ini` and enter the same number in **⚙** → *Live position*. The protocol is in TotK
Recomp's [docs/control.md](https://github.com/valentderah/totk-pc-recomp/blob/dev/docs/control.md).

Inside a shrine the game gives the shrine's own coordinates, which mean nothing on the map, and TotK Recomp can't tell
yet that Link is in one: the arrow is in the wrong place until he comes out. A connection that also answers `x-scene`
(such as [totk-live-bridge](https://github.com/eUnisk/totk-live-bridge), a separate program, on port 7778) names the
shrine, and the map then shows Link at its entrance.

## Run from source

Needs Python 3.10+. Double-click `start.bat` (Linux: `sh start.sh`, which makes a `.venv` when the
system Python lacks the packages), or:

```
pip install -r requirements.txt   # zstandard, to read the game's compressed files
python server.py                  # opens http://localhost:8787/ and walks you through setup
```

Running from source keeps data next to the code (`assets/`, `config.json`). `build_exe.bat` builds
`dist\TotKProgressMap.exe` with PyInstaller and `sh build_linux.sh` builds
`dist/TotKProgressMap-linux-x86_64`; pushing a `v*` tag builds both on GitHub Actions and
attaches them to a release. On Linux, running from source shows the app's own window when your Python
has pywebview with GTK or Qt (e.g. `python3-webview` on Debian and Ubuntu); otherwise it uses the browser.

Command-line tools: `python build_mapdata.py --romfs <install>\romfs` extracts the map data,
`python -c "import gamefiles, maptiles; maptiles.build_tiles(gamefiles.Romfs(r'<install>\romfs'), 'assets/tiles')"`
draws the map tiles, `python build_icons.py --romfs <install>\romfs` the map icons,
`python build_quests.py [--romfs DIR] [--lang EUen]` rebuilds the quest list (other
languages: `EUen`, `EUfr`, `EUde`, `JPja`, ...). `server.py` options: `--save-dir <folder>` (read
saves from there instead of the configured install), `--port 8787`, `--host 127.0.0.1`, `--browser` (use the browser instead of the app window),
`--no-browser` (no window or browser, just the local server).

The map page loads Leaflet from cdnjs, so the browser needs internet. The app also asks GitHub for its
latest release when it starts and every 12 hours, and shows a notice when there's a newer version;
nothing is downloaded or sent about you or your game. Turn it off in **⚙** → *Updates*.

## How it works

- `savefile.py` reads `progress.sav`: a table of `(u32 hash, u32 value)` pairs from offset `0x28`
  up to `MetaData.SaveTypeHash` (`0xa3db7114`), whose value points at a `u64` GUID array.
  An object is done when its completion hash has a non-zero value; shrines and Korok friends need
  `Clear`, lightroots `Open`; a shrine at `Open` or `Enter` is found but not finished. Sage's Wills,
  Addison's signs and treasure chests are done when their GUID is in the array. Skyview Towers use
  `IsOpenCannon.<tower>`, Dragon's Tears `Complete_DragonTearsNN`, Great Fairies `IsAppear_DressFairy_NN`.
  Lynels are only shown, not tracked: their defeat flags reset with every Blood Moon.
- Quests: the game's Challenge table lists each quest's steps (`Ready`, `Step1`, `Step1a`, …,
  `Complete`) with destination points; the save holds an enum `Step_<quest>` whose value is the
  murmur3 hash of the current step name (`NotReady` = locked, `Ready` = not started). The message
  file `ChallengeMsg/Info_<quest>` has the quest name and the log text under the same step labels.
  A quest's prerequisite (`DependFlagName`) is a flag or a BoolExp from `GameData/GameDataList`: a
  postfix program (0 GetBool, 10 BoolExp, 1/12 + 2 enum `==`/`>` value, 3 AND, 4 OR, 5 NOT) that
  `savefile.evaluate` runs against the save.
  `gamefiles.py` has small readers for the formats involved (zstd with the game's dictionaries,
  SARC, MSBT, BYML).
- Unexplored regions (`towerreveal.py`): the game has each map tile ready for every combination of the towers that uncover
  it, and names the versions by letters. Which tower a letter is comes from matching the tiles with the game's 15 tower
  masks (`UI/Map/MainFieldOpenMask`). `/api/reveal?slot=…` says which version of each tile a save needs and has the missing
  ones drawn. The page only asks while the setting is on.
- Unlit Depths (`depthsreveal.py`, `web/depths.js`): the game covers them itself, with a mask it works out from the
  Lightroots. The page does the same arithmetic as the game's shader, with the settings and the grid from your game files,
  so there are no extra map tiles to keep.
- `server.py` serves the page and `/api/slots`, `/api/progress?slot=latest|0-5`. "Latest" is the slot
  written most recently. It only reads the save folder, never writes to it.
- `web/` is the map (Leaflet). World `(x, z)` maps to pixel `750 + x/8, 750 + z/8` on a 1500 px map;
  height `y >= 750` is sky and `y < -50` is depths.

The map, the collectibles and the quests are read from your own TotK Recomp game files on your PC
(`maptiles.py`, `build_mapdata.py`, `build_quests.py`, `build_icons.py`); see [docs/PROGRESS.md](docs/PROGRESS.md)
for the formats and save flags. The map icons are the game's own map, item and compendium icons, also
taken from your files; the app's own SVG icons (`web/icons/`) are used when they're not available.
Korok puzzle types and routes come from the game's placement data too. Nothing is downloaded, and
nothing game-derived is shipped in this repository, so the app needs TotK Recomp's game files.

## Thanks

- [coenraadhuman](https://github.com/coenraadhuman), whose [hyrule-progress](https://github.com/coenraadhuman/hyrule-progress)
  showed regions without their tower as the game's blueprint first, and who suggested it here
  ([#21](https://github.com/phatnguyen-v1/totk-progress/issues/21)). How `towerreveal.py` finds each tower's region follows
  their code (MIT License), and their work on the Depths' Lightroots led to the settings that `depthsreveal.py` reads.
- [eUnisk](https://github.com/eUnisk) for showing Link at a shrine's entrance
  ([#18](https://github.com/phatnguyen-v1/totk-progress/pull/18)), the closer zoom
  ([#5](https://github.com/phatnguyen-v1/totk-progress/pull/5)) and the fix for download managers grabbing the map tiles
  ([#4](https://github.com/phatnguyen-v1/totk-progress/pull/4)).
- [valentderah](https://github.com/valentderah) and the [TotK Recomp](https://github.com/valentderah/totk-pc-recomp)
  project, for the port itself and for taking in the read-only connection the live position uses
  ([#1148](https://github.com/valentderah/totk-pc-recomp/pull/1148)).
- [ali-ee](https://github.com/ali-ee), whose [BotW fork](https://github.com/ali-ee/botw-progress) showed area names
  first, and [Hyrule Compass](https://github.com/Talha-Gencan/Hyrule-Compass) by Talha-Gencan for the idea of the hints.

## Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by
[SignPath Foundation](https://signpath.org/). The project is applying for it: releases are not signed yet. Team roles,
the privacy policy and how to remove the app: [Code signing policy](docs/code-signing.md).

## License

The code in this repository is under the [MIT License](LICENSE). It covers this project's own code
only: the game data and maps that the app builds or downloads into `assets/`
come from *The Legend of Zelda: Tears of the Kingdom* and are not part of it. This is an
unofficial fan project, not affiliated with or endorsed by Nintendo.

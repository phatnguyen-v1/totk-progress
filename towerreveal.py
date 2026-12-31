"""The map as your Skyview Towers have uncovered it: which towers uncover each map tile of the Surface and the Sky, and
the game's own tiles for the ones that aren't all uncovered. The Depths have one version of each tile; what they need
instead (depthsreveal.py) is kept along with these.

The game has every tile in a version for each set of the towers that uncover it, with a letter per tower (T uncovered,
F not), so nothing has to be blended: a region without its tower is a matter of which tile to show. The letters don't
say whose they are. The game's mask of each tower's region (UI/Map/MainFieldOpenMask/G_OpenMask_<NN>, Tower<NN>) does,
once it's known where on the map it goes: its size is a whole number of tiles, and it lies where it matches what single
letters uncover. A tile's letters are its towers in ascending order.

Finding that place (letter_parts, mask_pieces, place) follows hyrule-progress's games/totk/towerregions.py
(https://github.com/coenraadhuman/hyrule-progress), Copyright (c) 2026 Coenraad Human, used under the MIT License: the
same terms as this project's LICENSE.

Tiles are drawn only when a save needs them, into tiles/reveal/<built>/<layer>/<lod>/<bits>/ (bit i: Tower<i + 1> is on;
<built>: the map tiles they go with, so a rebuild draws them again), and kept. The Depths' grid is in grid/<lod>/ there.
"""
import json
import multiprocessing
import os
import re
import shutil
import threading
import traceback
from concurrent.futures import ProcessPoolExecutor, as_completed
from concurrent.futures.process import BrokenProcessPool
from pathlib import Path

import depthsreveal
import gamefiles
import maptiles

MASKS = 'UI/Map/MainFieldOpenMask/G_OpenMask_'
MASK = re.compile(r'G_OpenMask_(\d\d)\.bntx\.zs$')
MASK_LOD, MASK_PX = '03', 135   # the detail level the masks are drawn at, and its pixels a tile
VISIBLE = 6                     # brightness (of 255) between two versions that counts as a difference
COLS, ROWS = 12, 10
LAYERS = ('surface', 'sky')


# ---- which towers uncover a tile. Pictures as whole numbers, a bit per pixel: fast to compare, without numpy.

def _bits(picture):
    return int.from_bytes(picture.convert('1', dither=0).tobytes(), 'big')


def _read(romfs, path):
    from PIL import Image
    w, h, px = maptiles.decode_bntx(romfs.read(path))
    return Image.frombytes('RGBA', (w, h), px)


def letter_parts(romfs, versions):
    """What each letter uncovers of a tile: where the version with only that letter T differs from the blueprint."""
    from PIL import ImageChops
    parts = []
    for n in {len(letters) for letters in versions}:
        blueprint = _read(romfs, versions['F' * n]).convert('RGB')
        for i in range(n):
            alone = _read(romfs, versions['F' * i + 'T' + 'F' * (n - i - 1)]).convert('RGB')
            change = ImageChops.difference(alone, blueprint).convert('L')
            parts.append(_bits(change.point(lambda v: 255 if v > VISIBLE else 0)))
    return parts


def mask_pieces(mask):
    """A tower's mask cut into tiles: {(col, row): its pixels there}, counted from the mask's own corner."""
    alpha = mask.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    px = MASK_PX
    return {(c, r): _bits(alpha.crop((c * px, r * px, (c + 1) * px, (r + 1) * px)))
            for c in range(mask.width // px) for r in range(mask.height // px)}


def place(pieces, parts):
    """The tile the mask's corner lies on: where its pieces match one letter's part of each tile under them best."""
    def match(piece, spot):
        return max(2 * (piece & part).bit_count() - (piece ^ part).bit_count() for part in parts[spot]) if piece else 0

    wide, high = max(c for c, _ in pieces) + 1, max(r for _, r in pieces) + 1
    corners = [(c, r) for r in range(ROWS - high + 1) for c in range(COLS - wide + 1)]
    return max(corners, key=lambda at: sum(match(piece, (at[0] + c, at[1] + r)) for (c, r), piece in pieces.items()))


def pick_towers(coverage, lengths):
    """The towers of a tile, in the order of its letters. `coverage`: {tower: its mask's pixels there}; `lengths`: how
    many letters the tile's versions have. A few tiles in the sea also have versions from before the regions were
    final, with a letter too many, and some masks have stray pixels on a tile that isn't theirs."""
    covering = sorted((t for t, n in coverage.items() if n), key=lambda t: -coverage[t])
    n = max((n for n in lengths if n <= len(covering)), default=0)
    if not n:
        raise ValueError("the towers' regions don't match the map tiles")
    return sorted(covering[:n])


def tile_towers(romfs, versions):
    """{(col, row): its towers (1: Tower01), in the order of its letters}. `versions`: maptiles.tile_versions."""
    masks = {int(m[1]): mask_pieces(_read(romfs, path)) for path in romfs.find(MASKS) if (m := MASK.search(path))}
    spots = [(c, r) for c in range(COLS) for r in range(ROWS)]
    if not masks or any(('G', MASK_LOD, *spot) not in versions for spot in spots):
        raise ValueError("no towers' regions in the game files")
    parts = {spot: letter_parts(romfs, versions['G', MASK_LOD, *spot]) for spot in spots}
    coverage = {spot: {} for spot in spots}
    for tower, pieces in masks.items():
        col, row = place(pieces, parts)
        for (c, r), piece in pieces.items():
            coverage[col + c, row + r][tower] = piece.bit_count()
    # the numbers of letters a tile has in every layer and level that gets drawn
    drawn = [(maptiles.LAYERS[layer], lod) for layer in LAYERS for lod in maptiles.LODS]
    return {spot: pick_towers(coverage[spot], set.intersection(
        *({len(letters) for letters in versions.get((*kind, *spot), ())} for kind in drawn))) for spot in spots}


# ---- what a save needs

def active(map_data, done):
    """The bits of the towers a save has activated. `done`: its Skyview Towers' part of savefile.parse, in the order of
    the map data."""
    return sum({1 << int(o['internal_name'][-2:]) - 1 for o, on in zip(map_data.get('skyview_towers', []), done) if on})


def uncovered(towers, on):
    """{(col, row): the bits of its towers that are on} of the tiles that aren't uncovered whole."""
    bits = {spot: sum(1 << t - 1 for t in ts) for spot, ts in towers.items()}
    return {spot: b & on for spot, b in bits.items() if b & ~on}


def letters_for(towers, bits):
    return ''.join('T' if bits >> t - 1 & 1 else 'F' for t in towers)


# ---- drawing, in processes: decoding a tile keeps Python's lock, so in threads it would hold up the app as well

_worker_romfs = None


def _start_worker(folder):
    """Runs in each worker process, before its first tile."""
    global _worker_romfs
    # behind the game, which may be running: a new tower's region is drawn while you play
    if os.name == 'nt':
        import ctypes
        kernel32 = ctypes.WinDLL('kernel32')
        kernel32.GetCurrentProcess.restype = ctypes.c_void_p
        kernel32.SetPriorityClass.argtypes = (ctypes.c_void_p, ctypes.c_uint32)
        kernel32.SetPriorityClass(kernel32.GetCurrentProcess(), 0x4000)   # BELOW_NORMAL_PRIORITY_CLASS
    else:
        os.nice(5)
    threading.Thread(target=_end_with_the_app, daemon=True).start()
    _worker_romfs = gamefiles.Romfs(folder)


def _end_with_the_app():
    """The app can be ended without a chance to stop its workers (Task Manager)."""
    multiprocessing.parent_process().join()
    os._exit(1)


def _draw(tile, romfs=None):
    """Draw one of `todo`: (romfs path, folder, lod, col, row), or the Depths' grid (no path). Returns its level."""
    path, folder, lod, col, row = tile
    romfs = romfs or _worker_romfs
    if path is None:
        depthsreveal.draw_grid(romfs, Path(folder), lod)
    else:
        maptiles.draw_tile(romfs, path, Path(folder), lod, col, row, method=2)
    return lod


def _workers():
    return max(1, min((os.cpu_count() or 2) - 1, 8))


class TowerReveal:
    """Draws the tiles a save needs, one save's at a time, in the background."""

    def __init__(self, tiles_dir):
        self.tiles_dir = Path(tiles_dir)
        self.dir = self.tiles_dir / 'reveal'
        self.lock = threading.Lock()
        self.running = False
        self.progress = 0.0
        self.error = None
        self.pool = None
        self.closed = False

    def close(self):
        """The app is closing: only the tiles being drawn right now are finished."""
        self.closed = True
        pool = self.pool
        if pool:
            pool.shutdown(wait=False, cancel_futures=True)

    def built(self):
        """Which map tiles these go with (meta.json's `built`): new after a rebuild. None while it's being written."""
        try:
            return str(json.loads((self.tiles_dir / 'meta.json').read_text(encoding='utf-8')).get('built', 0))
        except (OSError, ValueError):
            return None

    def kept_towers(self, built):
        """tile_towers from an earlier drawing, or None."""
        try:
            kept = json.loads((self.dir / built / 'towers.json').read_text(encoding='utf-8'))
            return {tuple(map(int, spot.split('-'))): towers for spot, towers in kept.items()}
        except (OSError, ValueError):
            return None

    def kept_depths(self, built):
        """depthsreveal.read_settings from an earlier drawing, or None."""
        try:
            return json.loads((self.dir / built / 'depths.json').read_text(encoding='utf-8'))
        except (OSError, ValueError):
            return None

    def keep(self, built, name, value):
        kept = self.dir / built / name
        kept.parent.mkdir(parents=True, exist_ok=True)
        tmp = kept.with_suffix('.part')
        tmp.write_text(json.dumps(value), encoding='utf-8')
        tmp.replace(kept)

    def missing_grids(self, built):
        """The levels whose grid is still to draw (its last piece is drawn last)."""
        return [lod for lod in maptiles.LODS
                if not (self.dir / built / 'grid' / lod / depthsreveal.grid_pieces(lod)[-1][0]).is_file()]

    def missing(self, built, tiles):
        """The tiles still to draw: [(layer, lod, col, row, bits)], the less detailed levels first."""
        def drawn(layer, lod, col, row, bits):   # its last piece is drawn last
            return (self.dir / built / layer / lod / str(bits) / maptiles.pieces(lod, col, row)[-1][0]).is_file()

        todo = [(layer, lod, *spot, bits) for lod in maptiles.LODS for layer in LAYERS for spot, bits in tiles.items()]
        return [t for t in todo if not drawn(*t)]

    def status(self, open_romfs, on, may_draw=True):
        """{'ready': True, 'set': built, 'tiles': {'<col>-<row>': bits} (uncovered), 'depths': depthsreveal.read_settings}
        once every tile for the towers `on` is there. Until then {'ready': False, 'progress': 0 to 1}, and they get drawn, or, while not `may_draw` (the app
        is busy with the map), {'ready': False, 'progress': None}. Raises, once, when the last drawing failed.
        `open_romfs` gives the game files: only called to draw, as opening them reads their whole index."""
        with self.lock:
            built = self.built()
            if built is None:
                return {'ready': False, 'progress': None}
            towers, depths = self.kept_towers(built), self.kept_depths(built)
            if towers is not None and depths is not None and not self.missing_grids(built):
                tiles = uncovered(towers, on)
                if not self.missing(built, tiles):
                    return {'ready': True, 'set': built, 'tiles': {f'{c}-{r}': bits for (c, r), bits in tiles.items()},
                            'depths': depths}
            if self.error:
                error, self.error = self.error, None
                raise ValueError(error)
            if may_draw and not self.running:
                self.running, self.progress = True, 0.0
                threading.Thread(target=self.draw, args=(open_romfs, built, on), daemon=True).start()
            return {'ready': False, 'progress': round(self.progress, 3) if self.running else None}

    def draw(self, open_romfs, built, on):
        try:
            self.draw_missing(open_romfs(), built, on)
        except Exception as e:   # whatever it is, the page has to hear of it
            if self.closed:
                return
            traceback.print_exc()
            # (an OSError's own text has the whole path in it: that's for the log)
            self.error = f'{type(e).__name__}: {(isinstance(e, OSError) and e.strerror) or e}'
        finally:
            self.running = False

    def draw_missing(self, romfs, built, on):
        for old in self.dir.glob('*'):   # from before a rebuild
            if old.name != built:
                shutil.rmtree(old, ignore_errors=True)
        versions = maptiles.tile_versions(romfs)
        towers = self.kept_towers(built)
        if towers is None:
            towers = tile_towers(romfs, versions)
            self.keep(built, 'towers.json', {f'{c}-{r}': ts for (c, r), ts in towers.items()})
        if self.kept_depths(built) is None:
            self.keep(built, 'depths.json', depthsreveal.read_settings(romfs))
        todo = [(None, str(self.dir / built / 'grid' / lod), lod, None, None) for lod in self.missing_grids(built)]
        for layer, lod, col, row, bits in self.missing(built, uncovered(towers, on)):
            path = versions[maptiles.LAYERS[layer], lod, col, row][letters_for(towers[col, row], bits)]
            todo.append((path, str(self.dir / built / layer / lod / str(bits)), lod, col, row))
        # a tile's pixels, for the progress: the 3000 px level takes nearly all of the time
        cost = {'00': 100, '01': 8, '02': 1}
        total, done = sum(cost.get(t[2], 1) for t in todo), 0
        for lod in self.draw_all(romfs, todo):
            done += cost.get(lod, 1)
            self.progress = done / total

    def draw_all(self, romfs, todo):
        """Draw the tiles of `todo`; gives the level of each as it's done."""
        left = set(todo)
        if not left:
            return
        try:
            with ProcessPoolExecutor(min(_workers(), len(todo)), multiprocessing.get_context('spawn'),
                                     _start_worker, (str(romfs.folder),)) as self.pool:
                if self.closed:
                    return
                tiles = {self.pool.submit(_draw, tile): tile for tile in todo}
                try:
                    for drawn in as_completed(tiles):
                        lod = drawn.result()
                        left.discard(tiles[drawn])
                        yield lod
                finally:
                    self.pool.shutdown(wait=False, cancel_futures=True)   # after an error the rest needn't be drawn
        except (OSError, BrokenProcessPool) as e:   # no worker processes here: one by one
            print(f'Tower reveal: drawing one by one ({type(e).__name__}: {e})')
            for tile in todo:
                if tile in left and not self.closed:
                    yield _draw(tile, romfs)
        finally:
            self.pool = None

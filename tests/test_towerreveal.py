"""Which towers uncover each map tile, and the tiles drawn for a save's towers (made-up regions and tiles)."""
import json
import re
import shutil
import threading
import time
from pathlib import Path

import pytest
from PIL import Image, ImageDraw

import depthsreveal
import gamefiles
import maptiles
import towerreveal
from towerreveal import TowerReveal, active, letters_for, pick_towers, tile_towers, uncovered

PX = towerreveal.MASK_PX
SPOTS = [(c, r) for c in range(12) for r in range(10)]
# The made-up regions on the whole map, in the masks' pixels: tower 9 the west; east of a slanted line north of row 5,
# tower 3; the rest tower 5
WEST, SOUTH = 5 * PX + 40, 5 * PX + 70
SHAPES = {9: [(0, 0), (WEST, 0), (WEST + 60, 10 * PX), (0, 10 * PX)],
          3: [(WEST + 1, 0), (12 * PX, 0), (12 * PX, SOUTH), (WEST + 31, SOUTH + 5)],
          5: [(WEST + 32, SOUTH + 6), (12 * PX, SOUTH + 1), (12 * PX, 10 * PX), (WEST + 61, 10 * PX)]}
BLUEPRINT, UNCOVERED = (30, 20, 20), (90, 120, 60)


def region(tower):
    picture = Image.new('1', (12 * PX, 10 * PX))
    ImageDraw.Draw(picture).polygon(SHAPES[tower], fill=1)
    return picture


def at(picture, col, row):
    return picture.crop((col * PX, row * PX, (col + 1) * PX, (row + 1) * PX))


class Game:
    """Game files with the made-up regions: masks as small as whole tiles allow, and every version of each tile."""

    def __init__(self, leftover=()):
        self.pictures, self.towers, self.opened = {}, {}, 0
        regions = {t: region(t) for t in SHAPES}
        for t, picture in regions.items():
            x0, y0, x1, y1 = picture.getbbox()
            box = (x0 // PX * PX, y0 // PX * PX, -(-x1 // PX) * PX, -(-y1 // PX) * PX)
            mask = Image.new('RGBA', (box[2] - box[0], box[3] - box[1]), (255, 255, 255, 0))
            mask.putalpha(picture.crop(box).convert('L'))
            self.pictures[f'{towerreveal.MASKS}{t:02d}.bntx.zs'] = mask
        for spot in SPOTS:
            self.towers[spot] = [t for t in sorted(regions) if at(regions[t], *spot).getbbox()]
            for n in {len(self.towers[spot]), *([len(self.towers[spot]) + 1] if spot in leftover else [])}:
                for bits in range(1 << n):
                    letters = ''.join('T' if bits >> i & 1 else 'F' for i in range(n))
                    tile = Image.new('RGB', (PX, PX), BLUEPRINT)
                    for t, letter in zip(self.towers[spot], letters):
                        if letter == 'T':
                            tile.paste(UNCOVERED, mask=at(regions[t], *spot))
                    for layer in 'GS':
                        for lod in ('03', *maptiles.LODS):
                            self.pictures[f'{maptiles.TILES}{layer}_{spot[0]:02d}-{spot[1]:02d}_{lod}_{letters}.bntx.zs'] = tile

    def find(self, prefix):
        return sorted(p for p in self.pictures if p.startswith(prefix))

    def dicts(self):
        pass

    def open(self):
        self.opened += 1
        return self


@pytest.fixture(scope='module')
def game():
    return Game()


@pytest.fixture(autouse=True)
def pictures(monkeypatch):
    monkeypatch.setattr(towerreveal, '_read', lambda romfs, path: romfs.pictures[path])


def test_a_tile_has_the_towers_whose_regions_reach_it_in_the_order_of_its_letters(game):
    found = tile_towers(game, maptiles.tile_versions(game))

    assert found == game.towers
    assert found[0, 0] == [9]
    assert found[5, 5] == [3, 5, 9]


def test_versions_with_a_letter_too_many_are_passed_over():
    game = Game(leftover=[(11, 6), (5, 2)])

    found = tile_towers(game, maptiles.tile_versions(game))

    assert found[11, 6] == [5]
    assert found[5, 2] == [3, 9]


@pytest.mark.parametrize(('coverage', 'lengths', 'towers'), [
    ({9: 2, 10: 18225}, {1}, [10]),            # two stray pixels of tower 9
    ({14: 18225}, {1, 2}, [14]),               # versions from before
    ({14: 8000, 7: 10225, 11: 0}, {2}, [7, 14]),
    ({8: 5, 6: 9000, 13: 9000}, {3}, [6, 8, 13]),
])
def test_the_towers_of_a_tiles_letters(coverage, lengths, towers):
    assert pick_towers(coverage, lengths) == towers


@pytest.mark.parametrize(('coverage', 'lengths'), [({}, {1}), ({3: 100}, {2}), ({3: 100}, set())])
def test_regions_that_dont_match_the_tiles_are_an_error(coverage, lengths):
    with pytest.raises(ValueError, match='match'):
        pick_towers(coverage, lengths)


def test_game_files_without_masks_or_tiles_are_an_error(game):
    masks = {p: v for p, v in game.pictures.items() if p.startswith(towerreveal.MASKS)}
    tiles = {p: v for p, v in game.pictures.items() if p not in masks}
    for pictures in (masks, tiles):
        other = Game.__new__(Game)
        other.pictures = pictures
        with pytest.raises(ValueError, match='regions'):
            tile_towers(other, maptiles.tile_versions(other))


def test_the_towers_a_save_has_activated():
    map_data = {'skyview_towers': [{'internal_name': f'Tower{n:02d}'} for n in (3, 1, 15)]}

    assert active(map_data, [True, False, True]) == 1 << 2 | 1 << 14
    assert active(map_data, [False, False, False]) == 0
    assert active({}, []) == 0


def test_only_tiles_with_a_tower_missing_are_not_whole():
    towers = {(5, 4): [1, 6], (1, 1): [5]}

    assert uncovered(towers, 0) == {(5, 4): 0, (1, 1): 0}
    assert uncovered(towers, 0b1) == {(5, 4): 0b1, (1, 1): 0}
    assert uncovered(towers, 0b10001) == {(5, 4): 0b1}
    assert uncovered(towers, 0b110001) == {}


def test_the_letters_of_a_version():
    assert letters_for([1, 6, 13], 1 << 5) == 'FTF'
    assert letters_for([1, 6, 13], 1 | 1 << 12) == 'TFT'


class Names:
    """Game files that are only names."""

    def __init__(self, *names):
        self.names = names

    def find(self, prefix):
        return sorted(f'{maptiles.TILES}{n}.bntx.zs' for n in self.names)


def test_the_versions_of_a_tile_are_complete_ones_in_one_world_state():
    names = ['F', 'T', 'F_A', 'F_B', 'T_A', 'T_B']
    romfs = Names(*(f'S_04-02_00_{n}' for n in names), 'U_01-01_02', 'G_11-06_02_T', 'G_11-06_02_TT', 'G_11-06_02_FF', 'Grid_00')
    path = f'{maptiles.TILES}{{}}.bntx.zs'.format

    assert maptiles.tile_versions(romfs)['S', '00', 4, 2] == {'F': path('S_04-02_00_F_A'), 'T': path('S_04-02_00_T_A')}
    assert maptiles.pick_variants(romfs, maptiles.TILES) == {
        ('S', '00', 4, 2): path('S_04-02_00_T_A'), ('U', '02', 1, 1): path('U_01-01_02'), ('G', '02', 11, 6): path('G_11-06_02_TT')}


# ---- drawing

ALL = 1 << 2 | 1 << 4 | 1 << 8
KINDS = 2 * len(maptiles.LODS)   # Surface and Sky at each level


SETTINGS = {'scales': {}, 'extra': []}


@pytest.fixture(autouse=True)
def depths(monkeypatch):
    monkeypatch.setattr(depthsreveal, 'read_settings', lambda _romfs: SETTINGS)


class Drawn(list):
    """The names of the tiles drawn; `grids`: the levels the Depths' grid was drawn at."""

    def __init__(self):
        super().__init__()
        self.grids = []


@pytest.fixture
def drawn(monkeypatch):
    """Drawing a tile writes its empty pieces; the versions asked for are kept."""
    names, lock = Drawn(), threading.Lock()
    grids = names.grids

    def draw_tile(romfs, path, folder, lod, col, row, method=4):
        with lock:
            names.append(re.search(r'([^/]+)\.bntx', path)[1])
        folder.mkdir(parents=True, exist_ok=True)
        for name, _, _ in maptiles.pieces(lod, col, row):
            (folder / name).write_bytes(b'')

    def draw_grid(romfs, folder, lod):
        grids.append(lod)
        folder.mkdir(parents=True, exist_ok=True)
        for name, _, _ in depthsreveal.grid_pieces(lod):
            (folder / name).write_bytes(b'')

    monkeypatch.setattr(maptiles, 'draw_tile', draw_tile)
    monkeypatch.setattr(depthsreveal, 'draw_grid', draw_grid)
    in_this_process(monkeypatch)
    return names


def in_this_process(monkeypatch):
    monkeypatch.setattr(TowerReveal, 'draw_all', lambda _self, romfs, todo: (towerreveal._draw(t, romfs) for t in todo))


@pytest.fixture
def reveal(tmp_path):
    set_built(tmp_path, 100)
    return TowerReveal(tmp_path)


def set_built(folder, built):
    (folder / 'meta.json').write_text(json.dumps({'built': built}))


def until_done(reveal, game, on):
    """The status once the drawing it started is over."""
    end = time.time() + 30
    status = reveal.status(game.open, on)
    while not status['ready']:
        assert time.time() < end
        time.sleep(0.01)
        status = reveal.status(game.open, on)
    return status


def test_a_save_without_towers_gets_the_blueprint_everywhere(reveal, game, drawn, tmp_path):
    status = until_done(reveal, game, 0)

    assert status == {'ready': True, 'set': '100', 'tiles': {f'{c}-{r}': 0 for c, r in SPOTS}, 'depths': SETTINGS}
    assert len(drawn) == 120 * KINDS
    assert all('T' not in name for name in drawn)
    assert (tmp_path / 'reveal' / '100' / 'sky' / '02' / '0' / '5-4.webp').is_file()
    assert (tmp_path / 'reveal' / '100' / 'surface' / '00' / '0' / '5-4-3-3.webp').is_file()


def test_a_new_tower_draws_only_the_tiles_it_changes(reveal, game, drawn):
    until_done(reveal, game, 1 << 2)
    drawn.clear()

    tiles = until_done(reveal, game, 1 << 2 | 1 << 4)['tiles']

    changed = [s for s in SPOTS if 5 in game.towers[s] and game.towers[s] not in ([5], [3, 5])]
    assert tiles == {f'{c}-{r}': sum(1 << t - 1 for t in ts if t != 9) for (c, r), ts in game.towers.items() if 9 in ts}
    assert len(drawn) == len(changed) * KINDS
    assert 'G_05-05_02_TTF' in drawn


def test_the_depths_grid_is_drawn_once(reveal, game, drawn, tmp_path):
    until_done(reveal, game, 0)
    until_done(reveal, game, ALL)

    assert sorted(drawn.grids) == sorted(maptiles.LODS)
    assert (tmp_path / 'reveal' / '100' / 'grid' / '00' / '3-3.webp').is_file()


@pytest.mark.parametrize('gone', ['depths.json', 'grid/01/0-0.webp'])
def test_what_the_depths_need_is_made_again_when_its_gone(reveal, game, drawn, tmp_path, gone):
    """Also after an update from a version that only had the towers."""
    until_done(reveal, game, ALL)
    (tmp_path / 'reveal' / '100' / gone).unlink()

    assert until_done(reveal, game, ALL)['depths'] == SETTINGS
    assert (tmp_path / 'reveal' / '100' / gone).is_file()
    assert drawn == []


def test_with_every_tower_there_is_nothing_to_draw(reveal, game, drawn):
    assert until_done(reveal, game, ALL)['tiles'] == {}
    assert drawn == []


def test_the_game_files_are_opened_only_to_draw(reveal, game, drawn, tmp_path):
    until_done(reveal, game, 0)
    before = game.opened

    assert TowerReveal(tmp_path).status(game.open, 0)['ready']
    assert TowerReveal(tmp_path).status(game.open, ALL)['ready']
    assert game.opened == before


def test_after_a_rebuild_everything_is_drawn_again(reveal, game, drawn, tmp_path):
    until_done(reveal, game, 0)
    drawn.clear()
    set_built(tmp_path, 200)

    assert until_done(reveal, game, 0)['set'] == '200'
    assert len(drawn) == 120 * KINDS
    assert [p.name for p in (tmp_path / 'reveal').iterdir()] == ['200']


def test_a_damaged_or_missing_piece_is_drawn_again(reveal, game, drawn, tmp_path):
    until_done(reveal, game, 0)
    drawn.clear()
    shutil.rmtree(tmp_path / 'reveal' / '100' / 'sky' / '01')

    until_done(reveal, game, 0)

    assert len(drawn) == 120


def test_nothing_is_drawn_while_the_app_is_busy_with_the_map(reveal, game, drawn, tmp_path):
    assert reveal.status(game.open, 0, may_draw=False) == {'ready': False, 'progress': None}
    (tmp_path / 'meta.json').write_text('{"bui')   # being written
    assert reveal.status(game.open, 0) == {'ready': False, 'progress': None}
    assert not reveal.running
    assert drawn == []


def test_a_failed_drawing_is_told_once_then_tried_again(reveal, game, monkeypatch):
    def fail(*_args, **_kw):
        raise FileNotFoundError(2, 'gone', 'C:/a/path')

    monkeypatch.setattr(maptiles, 'draw_tile', fail)
    monkeypatch.setattr(depthsreveal, 'draw_grid', lambda *_: None)
    in_this_process(monkeypatch)

    with pytest.raises(ValueError, match='^FileNotFoundError: gone$'):
        until_done(reveal, game, 0)
    assert reveal.error is None
    assert not reveal.status(game.open, 0, may_draw=False)['ready']


@pytest.fixture
def empty_romfs(tmp_path):
    """Game files with nothing in them, for real worker processes: any tile fails there."""
    (tmp_path / 'romfs').mkdir()
    (tmp_path / 'romfs' / 'index.json').write_text('{"files": []}')
    return gamefiles.Romfs(tmp_path / 'romfs')


def test_an_error_in_a_worker_process_ends_the_drawing(empty_romfs, tmp_path):
    todo = [(f'{n}.bntx.zs', str(tmp_path), '02', n, 0) for n in range(40)]

    with pytest.raises(KeyError, match='bntx'):
        list(TowerReveal(tmp_path).draw_all(empty_romfs, todo))


def test_without_worker_processes_the_tiles_are_drawn_one_by_one(tmp_path, game, monkeypatch):
    drawn = []
    monkeypatch.setattr(maptiles, 'draw_tile', lambda _romfs, path, *_args, **_kw: drawn.append(path[:3]))

    def none(*_args, **_kw):
        raise OSError('no processes')

    monkeypatch.setattr(towerreveal, 'ProcessPoolExecutor', none)
    game.folder = tmp_path

    levels = list(TowerReveal(tmp_path).draw_all(game, [('G_1.bntx.zs', str(tmp_path), '02', 1, 0), ('G_2.bntx.zs', str(tmp_path), '01', 2, 0)]))

    assert levels == ['02', '01']
    assert drawn == ['G_1', 'G_2']


def test_nothing_more_is_drawn_once_the_app_closes(tmp_path, empty_romfs):
    reveal = TowerReveal(tmp_path)
    reveal.close()

    assert list(reveal.draw_all(empty_romfs, [('1.bntx.zs', str(tmp_path), '02', 1, 0)])) == []


def test_one_drawing_at_a_time(reveal, game, drawn):
    reveal.running, reveal.progress = True, 0.25

    assert reveal.status(game.open, 0) == {'ready': False, 'progress': 0.25}
    assert drawn == []


# ---- the page's words

@pytest.mark.parametrize('path', sorted((Path(__file__).parent.parent / 'web' / 'i18n').glob('*.json')), ids=lambda p: p.stem)
def test_every_language_has_the_settings_words(path):
    import server
    words, english = server.ui_strings(path.stem)['strings'], server.ui_strings('USen')['strings']

    keys = ['view.title', 'reveal.name', 'reveal.what', 'mystery.name', 'mystery.what', 'reveal.hint', 'reveal.drawing', 'reveal.error']
    assert '{pct}' in words['reveal.drawing']
    assert '{error}' in words['reveal.error']
    assert path.stem == 'USen' or all(words[k] != english[k] for k in keys)

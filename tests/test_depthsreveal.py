"""What a save has lit up of the Depths (made-up Lightroots; no game data), and web/depths.js drawing it."""
import json
import math
import shutil
import subprocess
from pathlib import Path

import pytest
from PIL import Image

import depthsreveal
import gamefiles
import maptiles
from depthsreveal import spots

JS = Path(__file__).parent.parent / 'web' / 'depths.js'


def root(n, x, z):
    return {'internal_name': f'CheckPoint{n:03d}', 'position': {'x': x, 'y': -500, 'z': z}}


# Three in a row, 1000 m and 600 m apart; the numbers aren't in the list's order
ROOTS = [root(7, 0, 0), root(2, 1000, 0), root(5, 1000, 600)]
PLAIN = {'scales': {}, 'extra': []}
EXTRA = {'scales': {'2': [2.0, 0.5]}, 'extra': [{'x': 500, 'z': 0, 'radius': 150, 'links': [7, 2]}]}


def test_a_lightroot_reaches_towards_the_nearest_other_one():
    assert spots(PLAIN, ROOTS, [True, False, False]) == [[0, 0, 500, 1], [1000, 0, 180, 0], [1000, 600, 180, 0]]


def test_a_lightroots_own_scales():
    assert spots(EXTRA, ROOTS, [False, False, False])[1] == [1000, 0, 90, 0]
    assert spots(EXTRA, ROOTS, [False, True, False])[1] == [1000, 0, 600, 1]


@pytest.mark.parametrize('done, shown', [([False] * 3, False), ([True, False, True], False), ([False, True, True], False),
                                         ([True, True, False], True), ([True] * 3, True)])
def test_an_extra_spot_needs_all_of_its_lightroots(done, shown):
    assert ([500, 0, 150, 2] in spots(EXTRA, ROOTS, done)) == shown


def test_the_only_lightroot_reaches_no_farther_than_the_games_limit():
    assert spots(PLAIN, ROOTS[:1], [True]) == [[0, 0, 5000, 1]]


class Romfs:
    def __init__(self, param):
        self.param = param

    def read(self, path):
        assert path == depthsreveal.PACK
        return self.param


@pytest.fixture
def unpacked(monkeypatch):
    monkeypatch.setattr(gamefiles, 'sarc', lambda data: {depthsreveal.PARAM: data})
    monkeypatch.setattr(gamefiles, 'byml', lambda data: data)


def test_the_settings_in_the_game_files(unpacked):
    param = {'ArrivalPointMaskParam': [{'PlusMetaballScale': 1.5, 'MinusMetaballScale': 0.5}, {}],
             'ExtendArrivalPointList': [{'LinkArrivalPointIndexList': [1], 'Position': {'X': 5, 'Y': 0, 'Z': 6}, 'Radius': 3}]}

    assert depthsreveal.read_settings(Romfs({'MinusFieldMapMaskParam': param})) == {
        'scales': {'0': [1.5, 0.5], '1': [1.0, 1.0]}, 'extra': [{'x': 5, 'z': 6, 'radius': 150, 'links': [1]}]}


def test_game_files_without_the_settings_are_an_error(unpacked):
    with pytest.raises(ValueError, match='mask'):
        depthsreveal.read_settings(Romfs({}))


def test_the_grid_keeps_its_colours_where_its_nearly_clear(monkeypatch, tmp_path):
    grid = Image.new('RGBA', (8, 8), (0, 72, 255, 1))
    grid.putpixel((5, 2), (40, 147, 255, 200))
    monkeypatch.setattr(maptiles, 'decode_bntx', lambda _data: (8, 8, grid.tobytes()))

    class Files:
        def read(self, _path):
            return b''

    depthsreveal.draw_grid(Files(), tmp_path, '00')
    depthsreveal.draw_grid(Files(), tmp_path / 'whole', '01')

    assert sorted(p.name for p in tmp_path.glob('*.webp')) == sorted(f'{x}-{y}.webp' for x in range(4) for y in range(4))
    piece = Image.open(tmp_path / '2-1.webp').convert('RGB')   # the pixels 4-5, 2-3; below them their opacity
    assert piece.size == (2, 4)
    assert [piece.getpixel(at) for at in ((0, 0), (1, 0), (0, 2), (1, 2))] == [(0, 72, 255), (40, 147, 255), (1, 1, 1), (200, 200, 200)]
    assert Image.open(tmp_path / 'whole' / '0-0.webp').size == (8, 16)


# ---- web/depths.js

def run(script, *args):
    """What `script` returns; D is DepthsMask, args its arguments."""
    node = shutil.which('node')
    if not node:
        pytest.skip('needs Node.js')
    code = f'const D = require({json.dumps(str(JS))}), args = JSON.parse(process.argv[1]);' \
           f'console.log(JSON.stringify((() => {{ {script} }})()))'
    return json.loads(subprocess.run([node, '-e', code, json.dumps(args)], capture_output=True, text=True, check=True).stdout)


OPEN = 'const m = D.create(); m.set(args[0]); const at = (x, z) => m.open[Math.floor((z + 4000) / 20) * 500 + Math.floor((x + 5000) / 20)];'


def test_without_a_lit_lightroot_everything_is_dark():
    assert run(OPEN + 'return m.open.reduce((a, b) => Math.max(a, b))', spots(PLAIN, ROOTS, [False] * 3)) == 0


def test_a_lit_lightroots_edge_is_at_its_radius():
    inside, edge, outside = run(OPEN + 'return [at(10, 10), at(490, 10), at(510, 10)]', [[10, 10, 500, 1]])

    assert inside == 1
    assert edge == pytest.approx(3 * (1.09 * math.exp(-math.log(2.18) * 480 / 500) - 0.5), abs=1e-5)
    assert outside == 0


def test_an_unlit_lightroot_takes_from_a_lit_ones_area():
    alone, beside = [run(OPEN + 'return at(250, 10)', s) for s in ([[10, 10, 500, 1]], [[10, 10, 500, 1], [310, 10, 300, 0]])]

    assert beside < alone


def test_one_more_lightroot_gives_the_same_as_starting_over():
    before, after = spots(EXTRA, ROOTS, [True, False, False]), spots(EXTRA, ROOTS, [True, True, False])

    assert run(OPEN + '''m.set(args[1]); m.set(args[0]); m.set(args[1]); const n = D.create(); n.set(args[1]);
        return m.open.reduce((a, v, i) => Math.max(a, Math.abs(v - n.open[i]), Math.abs(m.glow[i] - n.glow[i])), 0)''',
               before, after) < 1e-6


def test_what_a_square_of_the_map_shows():
    looks = run(OPEN + '''const l = (x, z, size) => D.look(m, x, z, size);
        const all = [l(-100, -100, 200), l(3000, 3000, 1000), l(-6000, -5000, 1000), l(0, 0, 1000)];
        m.set([...args[0], [4000, 0, 200, 1]]); all.push(l(0, 0, 1000)); m.set([[10, 10, 400, 1]]); all.push(l(0, 0, 1000));
        return all''', [[10, 10, 500, 1]])

    assert looks[:3] == ['open', 'dark', 'dark']
    assert looks[3].startswith('edge')
    assert looks[4] == looks[3]   # a Lightroot far away changes nothing here
    assert looks[5] != looks[3]


def test_the_colours_of_a_dark_and_an_uncovered_square():
    """The game's colours are of light: 0, 4, 8 (of 255) looks like 0, 34, 50."""
    dark, line, uncovered = run(OPEN + '''const px = 4, n = px * px * 4, map = new Uint8ClampedArray(n).fill(200);
        const grid = new Uint8ClampedArray(2 * n); grid.fill(255, n + 4, n + 8);   // black, opaque in one pixel
        const paint = (tile, x) => { const out = new Uint8ClampedArray(n); D.paint(out, tile, grid, px, m, x, 0, 80); return out; };
        const a = paint(null, 3000), b = paint(map, 0);
        return [[...a.slice(0, 4)], [...a.slice(4, 8)], [...b.slice(0, 4)]]''', [[10, 10, 500, 1]])

    assert dark == [0, 34, 50, 255]
    assert line == [0, 79, 88, 255]
    assert uncovered == [200, 200, 200, 255]

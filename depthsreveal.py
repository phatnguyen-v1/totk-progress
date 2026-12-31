"""The Depths as your Lightroots have lit them: what the page needs to draw them the way the game's own map does.

The game has one version of each Depths tile and covers what isn't lit itself, with a mask it works out from the
Lightroots (MinusFieldMapMaskParam) and a grid drawn on a dark blue (UI/Map/MainField/Grid_<level>). So nothing has to be
drawn for each set of Lightroots: this gives the spots of the mask, web/depths.js does the rest.

- A Lightroot reaches as far as the nearest other one is away, times 0.5 when lit (it uncovers), 0.3 when not (it
  covers), times a scale of its own.
- The game has a few more spots, for gaps between Lightroots. Each uncovers once every Lightroot it's linked to is lit.

The numbers are the game's own, read from its program and shaders. The way there started from hyrule-progress's
games/totk/depthsmask.py (https://github.com/coenraadhuman/hyrule-progress), Copyright (c) 2026 Coenraad Human, used
under the MIT License: the same terms as this project's LICENSE.
"""
from math import hypot

PACK = 'Pack/Bootup.Nin_NX_NVN.pack.zs'
PARAM = 'System/GameGraphics/ModelSceneExtensionParam/Default.game__gfx__ModelSceneExtensionParam.bgyml'
GRID = 'UI/Map/MainField/Grid_{lod}.bntx.zs'
LIT, UNLIT = 0.5, 0.3    # of the distance to the nearest other Lightroot
FARTHEST = 10000         # m: the most that distance counts for
EXTRA = 50               # m to a unit of an extra spot's Radius


def read_settings(romfs):
    """{'scales': {Lightroot number: [lit, unlit]}, 'extra': [{'x', 'z', 'radius' (m), 'links': [numbers]}]}."""
    import gamefiles
    try:
        param = gamefiles.byml(gamefiles.sarc(romfs.read(PACK))[PARAM])['MinusFieldMapMaskParam']
        scales = {str(i): [p.get('PlusMetaballScale', 1.0), p.get('MinusMetaballScale', 1.0)]
                  for i, p in enumerate(param['ArrivalPointMaskParam'])}
        extra = [{'x': p['Position']['X'], 'z': p['Position']['Z'], 'radius': p['Radius'] * EXTRA,
                  'links': list(p['LinkArrivalPointIndexList'])} for p in param['ExtendArrivalPointList']]
    except (KeyError, TypeError) as e:
        raise ValueError(f"no Lightroots' mask in the game files ({e})")
    return {'scales': scales, 'extra': extra}


def number(lightroot):
    """CheckPoint012 -> 12"""
    return int(lightroot['internal_name'][-3:])


def spots(settings, lightroots, done):
    """[[x, z, radius in m, kind]] of a save, kind 1: a lit Lightroot, 2: an extra spot (both uncover), 0: covers. `lightroots`: the map data's; `done`: which of them are
    lit, in the same order (savefile.parse)."""
    at = [(o['position']['x'], o['position']['z']) for o in lightroots]
    lit = {number(o) for o, on in zip(lightroots, done) if on}
    out = []
    for i, (o, (x, z)) in enumerate(zip(lightroots, at)):
        nearest = min([FARTHEST, *(hypot(x - a, z - b) for j, (a, b) in enumerate(at) if j != i)])
        plus, minus = settings['scales'].get(str(number(o)), (1.0, 1.0))
        on = number(o) in lit
        out.append([x, z, round(nearest * (LIT * plus if on else UNLIT * minus), 2), int(on)])
    out += [[e['x'], e['z'], e['radius'], 2] for e in settings['extra'] if lit.issuperset(e['links'])]
    return [s for s in out if s[2] > 0]


def draw_grid(romfs, folder, lod):
    """The game's grid at one level, cut like the map tiles: <sx>-<sy>.webp, its colours above its opacity. (In one
    picture with transparency the browser would lose the colours where it's nearly clear.)"""
    import maptiles
    from PIL import Image
    folder.mkdir(parents=True, exist_ok=True)
    w, h, px = maptiles.decode_bntx(romfs.read(GRID.format(lod=lod)))
    img = Image.frombytes('RGBA', (w, h), px)
    n = maptiles.SPLIT.get(lod, 1)
    pw, ph = w // n, h // n
    for name, sx, sy in grid_pieces(lod):
        part = img.crop((sx * pw, sy * ph, (sx + 1) * pw, (sy + 1) * ph))
        both = Image.new('RGB', (pw, 2 * ph))
        both.paste(part.convert('RGB'), (0, 0))
        both.paste(part.getchannel('A').convert('RGB'), (0, ph))
        tmp = folder / (name + '.part')
        both.save(tmp, 'WEBP', lossless=True, method=2)
        tmp.replace(folder / name)


def grid_pieces(lod):
    """The files a level's grid is saved as: [(name, the piece's column and row)]."""
    import maptiles
    n = maptiles.SPLIT.get(lod, 1)
    return [(f'{sx}-{sy}.webp', sx, sy) for sy in range(n) for sx in range(n)]

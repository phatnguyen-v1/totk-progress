import struct

import savefile
from build_mapdata import area_names
from savefile import mmh3


def entry(loc, *trans, zoom=None):
    return {'LocationName': f'Work/Location/{loc}.game__location__Location.gyml', 'Trans': [list(t) for t in trans],
            'TargetZoomLevel': zoom or [''] * len(trans)}


NAMES = {'Region': 'Testland', 'Region_Sky': 'Testland Sky', 'Pond': 'Test Pond', 'Pit': 'Test Pit', 'Town': 'Testville',
         'Statue': 'Test Statue', 'Shop': 'Test Shop'}


def one(areas, field='MainField', **kw):
    return area_names({field: areas}, NAMES, **kw)


def test_only_districts_and_small_spots():
    out = one({'District': [entry('Region', (1, 0, 2))], 'SpotSmallWater': [entry('Pond', (3, 0, 4))],
               'City': [entry('Town', (5, 0, 6))], 'ShopInn': [entry('Shop', (7, 0, 8))], 'SpotSmallMagma': None})
    assert [(a['name'], a['kind']) for a in out] == [('Testland', 'district'), ('Test Pond', 'water')]


def test_layer_is_not_taken_from_a_zero_height():
    assert one({'District': [entry('Region', (1, 0, 2))]})[0]['layer'] == 'surface'
    assert one({'District': [entry('Region_Sky', (1, 1000, 2))]})[0]['layer'] == 'sky'
    assert one({'SpotSmallOther': [entry('Pit', (1, 0, 2))]}, field='MinusField')[0]['layer'] == 'depths'


def test_labels_without_text_or_with_a_marker_are_left_out():
    areas = {'SpotSmallArtifact': [entry('NoText', (1, 0, 2)), entry('', (1, 0, 2)), entry('Statue', (1, 0, 2))]}
    assert one(areas, taken={mmh3('IsVisitLocation.Statue')}) == []


def test_several_labels_keep_their_zoom():
    a, = one({'SpotSmallWater': [entry('Pond', (1, 0, 2), (3.456, 0, 4), zoom=['', 'Nearest'])]})
    assert a['labels'] == [{'x': 1, 'z': 2, 'zoom': ''}, {'x': 3.46, 'z': 4, 'zoom': 'Nearest'}]


def test_visited_is_passed_on_but_not_counted(tmp_path):
    areas = one({'SpotSmallWater': [entry('Pond', (1, 0, 2)), entry('Pit', (1, 0, 2))]})
    table = [(mmh3('IsVisitLocation.Pond'), 1), (mmh3('IsVisitLocation.Pit'), 0)]
    buf = struct.pack('<II', savefile.HEADER_MAGIC, 1).ljust(savefile.TABLE_START, b'\0')
    buf += b''.join(struct.pack('<II', *e) for e in table)
    buf += struct.pack('<II', savefile.SAVE_TYPE_HASH, len(buf) + 8) + bytes(16)
    f = tmp_path / 'progress.sav'
    f.write_bytes(buf)
    out = savefile.parse(f, {'area_names': areas})
    assert out['areas'] == [True, False]
    assert not any(out['done'].values())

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

"""Popup hints (hints.py), on made-up placement data."""
import json
from pathlib import Path

import hints

AT = [100, 50, 200]


def test_links_say_what_a_chest_is_stuck_in():
    hint = lambda name, src, at=AT: hints.chest_hint('TBox_X', AT, links=[(name, src, at)])
    assert hint('FrozenInIce', 'Ice') == 'ice'
    assert hint('ActorHold', 'Golem') == 'construct'
    assert hint('ModelBind', 'Vine_End_01') == 'vine'
    assert hint('ModelBind', 'Something') is None
    assert hint('SomethingElse', 'Ice') is None


def test_only_what_is_on_top_covers_a_chest():
    hint = lambda src, dx: hints.chest_hint('TBox_X', AT, links=[('StackInfo', src, [AT[0] + dx, 51, AT[2]])])
    assert hint('Obj_Cage_01', 0) == 'cage'
    assert hint('Rock', 0.5) == 'covered'
    assert hint('Rock', 3) is None


def test_enemy_chests_need_an_enemy_in_their_group():
    foe = [('Enemy_X', [0, 0, 0])]
    assert hints.chest_hint('TBox_Field_Enemy', AT, group=foe) == 'enemies'
    assert hints.chest_hint('TBox_Field_Enemy_Assassin', AT, group=foe) == 'yiga'
    assert hints.chest_hint('TBox_Field_Wood_For_Enemy_Carrier', AT, group=foe) == 'cart'
    assert hints.chest_hint('TBox_Field_Enemy', AT) is None
    assert hints.chest_hint('TBox_Field_Wood', AT, group=foe) is None


def test_cracked_wall_must_be_at_the_chest():
    assert hints.chest_hint('TBox_X', AT, group=[('WallCrack', [100, 48, 200])]) == 'crack'
    assert hints.chest_hint('TBox_X', AT, group=[('WallCrack', [110, 48, 200])]) is None


def test_buried_is_motion_type_2_only():
    assert hints.chest_hint('TBox_X', AT, {'PlacementMotion_MotionType': 2}) == 'buried'
    assert hints.chest_hint('TBox_X', AT, {'PlacementMotion_MotionType': 1}) is None
    assert hints.chest_hint('TBox_X', AT) is None


def test_cave_name_from_the_placement_file():
    names = {'Cave_Somewhere_0001': 'Some Cave', 'Well_0002': 'Some Well'}
    name = lambda f: hints.cave_name(f'Banc/MainField/{f}', names)
    assert name('Cave/Cave_Somewhere_0001_GroupSet_000_Static.bcett.byml.zs') == 'Some Cave'
    assert name('Cave/Well_0002_Static.bcett.byml.zs') == 'Some Well'
    assert name('Cave/Cave_Somewhere_0009_Static.bcett.byml.zs') == ''    # no name in the game
    assert name('Cave/Cave_Somewhere_GroupSet_000_Static.bcett.byml.zs') == ''
    assert name('Cave/Pln_Building_Static.bcett.byml.zs') is None
    assert name('A-1_Static.bcett.byml.zs') is None


def test_shrine_quest_from_the_logic():
    shrines = {'D1': [0, 0, 0], 'D2': [1000, 0, 0]}
    pins = {'Carry01': [[1000, 0, 0]], 'Other': [[0, 0, 0]]}   # the pins point at the wrong ones: the logic wins
    words = {'D1': [{'Carry01_Finish'}], 'D2': [{'Other', 'Carry01_Start'}]}   # the id itself beats a flag
    assert hints.shrine_quests(shrines, words, pins, {}) == {'D1': 'Carry01', 'D2': 'Other'}


def test_shrine_quest_by_distance_only_when_near():
    shrines = {'D1': [0, 0, 0], 'D2': [1000, 0, 0], 'D3': [2000, 0, 0]}
    pins = {'Near': [[30, 0, 0]], 'Far': [[1100, 0, 0]], 'Event': []}
    assert hints.shrine_quests(shrines, {}, pins, {'Event': [[2010, 0, 0]]}) == {'D1': 'Near', 'D3': 'Event'}


def test_every_hint_has_its_text():
    folder = Path(__file__).parent.parent / 'web' / 'i18n'
    keys = {*hints.CHEST_LINKS.values(), 'vine', 'cage', 'covered', 'buried', 'enemies', 'yiga', 'cart', 'cave',
            'caveName', 'quest', 'carries'}
    texts = json.loads((folder / 'USen.json').read_text('utf-8'))
    assert keys == {k[5:] for k in texts if k.startswith('hint.')}
    for f in folder.glob('*.json'):
        own = {k[5:] for k in json.loads(f.read_text('utf-8')) if k.startswith('hint.')}
        assert own in (set(), keys), f.name    # none: a regional variant that takes them from its parent

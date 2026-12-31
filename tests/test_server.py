"""The phone view's address, the slot list's reading, Rebuild map data and the towers' regions, without a network, saves or game files."""
import json
import threading
import types
import urllib.error
import urllib.request

import pytest

import maptiles
import savefile
import server
from server import Lan, State


class FakeServer:
    def __init__(self, address, _handler):
        self.ip = address[0]
        self.closed = threading.Event()

    def serve_forever(self):
        pass

    def shutdown(self):
        pass

    def server_close(self):
        self.closed.set()


@pytest.fixture
def lan(monkeypatch):
    """The phone view turned on at 10.64.0.5, with servers that open no port."""
    for name, value in (('srv', None), ('url', None), ('error', None), ('port', 8787)):
        monkeypatch.setattr(Lan, name, value)
    monkeypatch.setattr(server, 'Server', FakeServer)
    monkeypatch.setattr(server, 'lan_address', lambda _current=None: '10.64.0.5')
    Lan.start(None)
    return Lan


@pytest.mark.parametrize('address', ['10.64.0.5', None])
def test_the_phone_view_stays_while_its_address_does_or_the_network_is_gone(lan, monkeypatch, address):
    before = lan.srv
    monkeypatch.setattr(server, 'lan_address', lambda _current=None: address)

    lan.follow_network(None)

    assert lan.srv is before


def test_the_phone_view_moves_to_the_new_address(lan, monkeypatch):
    before = lan.srv
    monkeypatch.setattr(server, 'lan_address', lambda _current=None: '192.168.1.22')

    lan.follow_network(None)

    assert lan.srv.ip == '192.168.1.22'
    assert '192.168.1.22' in lan.url
    assert before.closed.wait(5)


def test_a_phone_view_that_is_off_stays_off(lan):
    lan.stop()

    lan.follow_network(None)

    assert lan.srv is None


@pytest.fixture
def state(tmp_path, monkeypatch):
    """A State with a data folder of its own and no game set up."""
    monkeypatch.setattr(server, 'ASSETS', tmp_path / 'assets')
    monkeypatch.setattr(server, 'CONFIG', tmp_path / 'config.json')
    (tmp_path / 'assets').mkdir()
    return State()


def test_the_slot_list_reads_a_save_only_when_it_changed(tmp_path, monkeypatch):
    monkeypatch.setattr(server, 'ASSETS', tmp_path / 'assets')
    monkeypatch.setattr(server, 'CONFIG', tmp_path / 'config.json')
    read = []

    def save_info(path):
        read.append(path.parent.name)
        return {'version_id': 1, 'playtime': len(path.read_bytes())}

    monkeypatch.setattr(savefile, 'save_info', save_info)
    for n in (0, 1):
        (tmp_path / f'slot_0{n}').mkdir()
        (tmp_path / f'slot_0{n}' / 'progress.sav').write_bytes(b'one')
    state = State(save_override=str(tmp_path))

    state.slots()
    state.slots()
    assert read == ['slot_00', 'slot_01']

    (tmp_path / 'slot_01' / 'progress.sav').write_bytes(b'three')
    assert [s['playtime'] for s in state.slots()] == [3, 5]
    assert read == ['slot_00', 'slot_01', 'slot_01']


def test_rebuild_before_setup_is_refused(state):
    with pytest.raises(ValueError, match='Set up the app first'):
        state.rebuild()


def set_up(state, monkeypatch, game=True):
    info = {'path': '/games/totk', 'ok': True, 'game': game, 'notes': []}
    state.install = info
    monkeypatch.setattr(state, 'ready', lambda: True)
    monkeypatch.setattr(server, 'inspect', lambda _folder: info)
    started = []
    monkeypatch.setattr(state, 'start_upgrade', lambda *a, **k: started.append(k))
    return started


def test_rebuild_draws_everything_again(state, monkeypatch):
    started = set_up(state, monkeypatch)

    state.rebuild()

    assert started == [{'rebuild': True}]


def test_rebuild_without_game_files_is_refused(state, monkeypatch):
    started = set_up(state, monkeypatch, game=False)

    with pytest.raises(ValueError, match='No TotK Recomp game files'):
        state.rebuild()
    assert started == []


def test_rebuild_waits_for_a_running_job(state, monkeypatch):
    started = set_up(state, monkeypatch)
    state.job['running'] = True

    with pytest.raises(ValueError, match='busy updating the map'):
        state.rebuild()
    assert started == []


@pytest.mark.parametrize(('redraw', 'expected'), [(False, b'old'), (True, b'new')])
def test_tiles_already_there_are_drawn_again_only_when_asked(tmp_path, monkeypatch, redraw, expected):
    class Picture:
        def convert(self, _mode):
            return self

        def save(self, path, *_args, **_kw):
            path.write_bytes(b'new')

    from PIL import Image
    monkeypatch.setattr(Image, 'frombytes', lambda *_: Picture())
    monkeypatch.setattr(maptiles, 'decode_bntx', lambda _data: (1, 1, b''))
    code = next(iter(maptiles.LAYERS.values()))
    monkeypatch.setattr(maptiles, 'pick_variants', lambda *_: {(code, '02', 0, 0): 'tile'})
    layer = next(iter(maptiles.LAYERS))
    tile = tmp_path / layer / '02' / '0-0.webp'
    tile.parent.mkdir(parents=True)
    tile.write_bytes(b'old')
    (tmp_path / 'meta.json').write_text(json.dumps({'version': maptiles.TILES_VERSION}))

    maptiles.build_tiles(types.SimpleNamespace(read=lambda _path: b''), tmp_path, redraw=redraw)

    assert tile.read_bytes() == expected


TOWERS = [{'internal_name': 'Tower01'}, {'internal_name': 'Tower03'}]
LIGHTROOTS = [{'internal_name': f'CheckPoint00{i}', 'position': {'x': x, 'y': -500, 'z': 0}} for i, x in ((4, 0), (9, 1000))]
# the second one lit: half of the way to the other, the first one covers 0.3 of it
REVEALED = {'ready': True, 'set': '1', 'tiles': {}, 'depths': [[0, 0, 300, 0], [1000, 0, 500, 1]]}


@pytest.fixture
def played(tmp_path, monkeypatch):
    """A State whose slot 3 has the second of TOWERS (Tower03) activated and the second of LIGHTROOTS lit."""
    monkeypatch.setattr(server, 'ASSETS', tmp_path / 'assets')
    monkeypatch.setattr(server, 'CONFIG', tmp_path / 'config.json')
    (tmp_path / 'slot_03').mkdir()
    (tmp_path / 'slot_03' / 'progress.sav').write_bytes(b'save')
    (tmp_path / 'assets' / 'tiles').mkdir(parents=True)
    (tmp_path / 'assets' / 'tiles' / 'meta.json').write_text('{}')
    write_towers(tmp_path, TOWERS)
    # what a save gives: a flag per tower, in the order of the map data
    monkeypatch.setattr(savefile, 'parse', lambda _f, map_data: {'done': {
        'skyview_tower': [t['internal_name'] == 'Tower03' for t in map_data['skyview_towers']], 'lightroot': [False, True]}})
    monkeypatch.setattr(savefile, 'save_info', lambda _f: {'version_id': 1, 'playtime': 1})
    return State(save_override=str(tmp_path))


def write_towers(tmp_path, towers):
    (tmp_path / 'assets' / 'map_data.json').write_text(json.dumps({'skyview_towers': towers, 'lightroots': LIGHTROOTS}))


class AskedFor:
    """In place of TowerReveal: the towers and the leave to draw it was asked with."""

    def __init__(self):
        self.asked = []

    def status(self, _open_romfs, on, may_draw):
        self.asked.append((on, may_draw))
        return {'ready': True, 'set': '1', 'tiles': {}, 'depths': {'scales': {}, 'extra': []}}


@pytest.mark.parametrize('running', [False, True])
def test_the_reveal_is_for_the_towers_the_save_has_activated(played, running):
    played.tower_reveal = AskedFor()
    played.job = {'running': running}

    assert played.reveal(3) == REVEALED
    assert played.tower_reveal.asked == [(1 << 2, not running)]


def test_a_save_read_across_a_rebuild_goes_with_the_data_it_was_read_with(played, tmp_path, monkeypatch):
    """The rebuild ends while the save is being read: that answer is the old data's, the next one the new data's."""
    parse, played.tower_reveal = savefile.parse, AskedFor()

    def rebuilt_meanwhile(f, map_data):
        result = parse(f, map_data)
        monkeypatch.setattr(savefile, 'parse', parse)
        write_towers(tmp_path, TOWERS[::-1])
        played.reload()
        return result

    monkeypatch.setattr(savefile, 'parse', rebuilt_meanwhile)
    played.reveal(3)
    played.reveal(3)

    assert [on for on, _ in played.tower_reveal.asked] == [1 << 2, 1 << 2]
    assert played.progress(3)['done']['skyview_tower'] == [True, False]


@pytest.fixture
def served(played):
    """`played` over HTTP: get(path, remote) -> (status, answer)."""
    servers = {}
    for remote in (False, True):
        servers[remote] = server.Server(('127.0.0.1', 0), server.make_handler(played, [None], remote=remote))
        threading.Thread(target=servers[remote].serve_forever, daemon=True).start()

    def get(path, remote=False):
        try:
            with urllib.request.urlopen(f'http://127.0.0.1:{servers[remote].server_port}{path}', timeout=10) as r:
                return r.status, json.load(r)
        except urllib.error.HTTPError as e:
            return e.code, json.load(e)

    yield get
    for srv in servers.values():
        srv.shutdown()
        srv.server_close()


@pytest.mark.parametrize('remote', [False, True])
def test_the_page_and_a_phone_get_the_reveal(played, served, remote):
    played.tower_reveal = AskedFor()

    assert served('/api/reveal?slot=3', remote) == (200, REVEALED)
    assert served('/api/reveal?slot=latest', remote)[0] == 200


def test_the_reveal_before_setup_or_of_a_failed_drawing_is_an_error(played, served):
    class Fails:
        def status(self, *_args, **_kw):
            raise ValueError('OSError: disk full')

    played.tower_reveal = Fails()
    assert served('/api/reveal?slot=3') == (500, {'error': 'OSError: disk full'})
    played.map_data = None
    assert served('/api/reveal?slot=3')[0] == 409


def test_reading_the_progress_asks_nothing_of_the_reveal(played, served):
    played.tower_reveal = None

    assert served('/api/progress?slot=3')[0] == 200


def test_the_setting_is_kept(state):
    assert state.set_prefs({'reveal': True, 'other': 1}) == {'reveal': True}

"""The live position: reading the control socket's replies, and the poller against a stand-in for the game."""
import json
import re
import socket
import threading
import time
from pathlib import Path

import pytest

import server

# Replies as TotK Recomp's docs/control.md and runtime/control.c have them.
POS = (
    b'{"ok":true,"data":{"x":843.40,"y":119.10,"z":849.60,"yaw":-136.3,"heading":316.3,'
    b'"place":"totk:1 x=843.40 y=119.10 z=849.60 yaw=-136.3"}}'
)
HELP = (
    b'{"ok":true,"data":{"commands":[{"name":"help","args":"","help":""},{"name":"pos","args":"","help":""},'
    b'{"name":"state","args":"","help":""}]}}'
)
HELP_BRIDGE = HELP.replace(b'"state"', b'"x-scene"')
NO_SAVE = b'{"ok":false,"error":"No save loaded"}'
WORLD = b'{"ok":true,"data":{"scene":"MainField","shrine":false}}'
SHRINE = b'{"ok":true,"data":{"scene":"Dungeon062","shrine":true}}'


def pos_at(x, y, z):
    return b'{"ok":true,"data":{"x":%d,"y":%d,"z":%d,"yaw":0,"place":"totk:1 x=%d y=%d z=%d yaw=0"}}' % (x, y, z, x, y, z)


class FakeGame:
    """Answers one line per request on 127.0.0.1, like the game. `replies` can change while it runs."""

    def __init__(self, **replies):
        self.replies = {'help': HELP, 'pos': POS, **{k.replace('_', '-'): v for k, v in replies.items()}}
        self.asked = []
        self.clients = []
        self.listener = socket.create_server(('127.0.0.1', 0))
        self.port = self.listener.getsockname()[1]
        threading.Thread(target=self._accept, daemon=True).start()

    def _accept(self):
        while True:
            try:
                client, _ = self.listener.accept()
            except OSError:
                return
            self.clients.append(client)
            threading.Thread(target=self._serve, args=(client,), daemon=True).start()

    def _serve(self, client):
        try:
            with client, client.makefile('rb') as lines:
                for line in lines:
                    command = line.decode().strip()
                    self.asked.append(command)
                    reply = self.replies.get(command, b'{"ok":false,"error":"unknown command"}')
                    if reply is not None:   # None: a game that hangs
                        client.sendall(reply + b'\n')
        except OSError:
            pass

    def close(self):
        self.listener.close()
        for client in self.clients:
            try:
                client.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass


@pytest.fixture
def play():
    """Starts a game and the app's poller for it; both end with the test."""
    started = []

    def start(**replies):
        game = FakeGame(**replies)
        live = server.LiveGame(game.port)
        started.append((game, live))
        return game, live

    yield start
    for game, live in started:
        with live.lock:
            live.stop = True
        game.close()


def wait_for(live, check, seconds=5):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        status = live.status()
        if check(status):
            return status
        time.sleep(0.02)
    pytest.fail(f'still {status}')


def test_pos_reply():
    r = server.parse_pos_reply(POS)
    assert (r['live'], r['in_world']) == (True, True)
    assert (r['x'], r['y'], r['z']) == (843.4, 119.1, 849.6)
    assert r['heading'] == pytest.approx(316.3)


def test_pos_reply_without_a_facing():
    # The game leaves yaw and heading out when Link's rotation can't be read
    r = server.parse_pos_reply(b'{"ok":true,"data":{"x":1,"y":2,"z":3,"place":"totk:1 x=1.00 y=2.00 z=3.00"}}')
    assert r['live'] and 'heading' not in r


@pytest.mark.parametrize(
    'line, reason',
    [
        (NO_SAVE, 'not_in_world'),
        (b'{"ok":false,"error":"unknown command"}', 'unreadable'),
        (POS.replace(b'totk:', b'botw:'), 'unreadable'),   # Savage Wind on the same port
        (b'{"ok":true,"data":{"x":NaN,"y":2,"z":3,"place":"totk:1"}}', 'unreadable'),
        (b'{"ok":true,"data":{"y":2,"z":3,"place":"totk:1"}}', 'unreadable'),
        (b'{"ok":true}', 'unreadable'),
        (b'[]', 'unreadable'),
        (b'SSH-2.0-OpenSSH', 'unreadable'),
    ],
)
def test_no_position(line, reason):
    r = server.parse_pos_reply(line)
    assert (r['live'], r['reason']) == (False, reason)


def test_help_and_scene_replies():
    assert server.parse_help_reply(HELP) == {'help', 'pos', 'state'}
    assert server.parse_help_reply(b'nonsense') == set()
    assert server.parse_scene_reply(SHRINE) == 'Dungeon062'
    assert server.parse_scene_reply(WORLD) is None
    assert server.parse_scene_reply(NO_SAVE) is None


@pytest.mark.parametrize('port, ok', [(1, True), (65535, True), (0, False), (65536, False), (True, False), ('7777', False)])
def test_ports(port, ok):
    assert server.valid_port(port) is ok


def test_follows_the_game_and_only_reads(play):
    game, live = play()
    first = wait_for(live, lambda s: s['live'])
    assert first['x'] == 843.4 and first['port'] == game.port
    game.replies['pos'] = pos_at(10, 20, 30)
    assert wait_for(live, lambda s: s.get('x') == 10)['seq'] > first['seq']
    assert set(game.asked) == {'help', 'pos'}


def test_title_screen_then_a_save(play):
    game, live = play(pos=NO_SAVE)
    wait_for(live, lambda s: s['reason'] == 'not_in_world')
    game.replies['pos'] = POS
    wait_for(live, lambda s: s['live'])


def test_game_closed(play):
    game, live = play()
    wait_for(live, lambda s: s['live'])
    game.close()
    assert wait_for(live, lambda s: not s['live'])['reason'] in ('missing', 'stale')


def test_game_that_stops_answering(play, monkeypatch):
    monkeypatch.setattr(server, 'LIVE_BUSY_S', 3.0)
    game, live = play()
    wait_for(live, lambda s: s['live'])
    game.replies['pos'] = None
    assert wait_for(live, lambda s: not s['live'])['reason'] in ('missing', 'stale')


def reasons_while(live, seconds):
    """Every status shown in this time, as the page would see it."""
    seen, end = set(), time.monotonic() + seconds
    while time.monotonic() < end:
        status = live.status()
        seen.add('live' if status['live'] else status['reason'])
        time.sleep(0.02)
    return seen


def test_loading_a_save_does_not_look_like_a_closed_game(play, monkeypatch):
    # While a save loads the game takes the connection but answers nothing for seconds
    monkeypatch.setattr(server, 'LIVE_TIMEOUT_S', 0.2)
    game, live = play(pos=NO_SAVE)
    wait_for(live, lambda s: s['reason'] == 'not_in_world')
    game.replies.update(help=None, pos=None)
    assert reasons_while(live, 1.5) == {'not_in_world'}
    game.replies.update(help=HELP, pos=POS)
    wait_for(live, lambda s: s['live'], seconds=1)   # asked again at once, not after a growing wait


def test_a_busy_game_keeps_the_last_position_for_a_while(play, monkeypatch):
    monkeypatch.setattr(server, 'LIVE_TIMEOUT_S', 0.2)
    monkeypatch.setattr(server, 'LIVE_STALE_S', 0.8)
    monkeypatch.setattr(server, 'LIVE_BUSY_S', 2.5)
    game, live = play()
    wait_for(live, lambda s: s['live'])
    game.replies.update(help=None, pos=None)
    assert reasons_while(live, 1.8) == {'live'}
    # A game that hangs for good: not live, but not taken for a closed one either
    wait_for(live, lambda s: not s['live'])
    assert reasons_while(live, 1) == {'stale'}


def test_closed_while_loading(play, monkeypatch):
    monkeypatch.setattr(server, 'LIVE_TIMEOUT_S', 0.2)
    game, live = play(pos=NO_SAVE)
    wait_for(live, lambda s: s['reason'] == 'not_in_world')
    game.replies.update(help=None, pos=None)
    time.sleep(0.5)
    game.close()
    wait_for(live, lambda s: s['reason'] == 'missing')


def test_a_port_that_never_answers_is_no_game(play, monkeypatch):
    monkeypatch.setattr(server, 'LIVE_TIMEOUT_S', 0.2)
    game, live = play(help=None, pos=None)
    assert reasons_while(live, 1) == {'missing'}


def test_shrine_until_the_position_is_the_worlds_again(play):
    game, live = play(help=HELP_BRIDGE, x_scene=SHRINE, pos=pos_at(0, 5, 0))
    assert wait_for(live, lambda s: s['live'])['shrine'] == 'Dungeon062'
    # On the way out the scene changes first, while pos still has the shrine's coordinates
    game.replies['x-scene'] = WORLD
    seen = live.status()['seq']
    assert wait_for(live, lambda s: s['seq'] > seen + 2)['shrine'] == 'Dungeon062'
    game.replies['pos'] = pos_at(900, 120, 850)
    assert 'shrine' not in wait_for(live, lambda s: s.get('x') == 900)


def test_every_language_has_the_live_texts():
    folder = Path(__file__).parent.parent / 'web' / 'i18n'
    english = json.loads((folder / 'USen.json').read_text('utf-8'))
    keys = {k for k in english if k.startswith('live.')}
    assert {'live.guide.step1', 'live.guide.step2', 'live.chip.on', 'live.chip.off'} <= keys
    for f in folder.glob('*.json'):
        if f.stem in server.I18N_PARENT:   # a regional variant takes them from its parent
            continue
        texts = json.loads(f.read_text('utf-8'))
        assert {k for k in texts if k.startswith('live.')} == keys, f.name
        for k in keys:
            assert set(re.findall(r'{\w+}', texts[k])) == set(re.findall(r'{\w+}', english[k])), (f.name, k)

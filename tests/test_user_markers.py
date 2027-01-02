"""Tests for player-placed map stamps and pins (beacons) in progress.sav."""
import struct

import savefile


def _build_save(entries):
    """Build a minimal valid progress.sav from {hash: raw_payload_bytes}."""
    table_entries = []
    payload = bytearray()
    # Reserve space for header (0x28) + entries + SaveTypeHash terminator
    payload_start = savefile.TABLE_START + (len(entries) + 1) * 8
    for h, raw in entries.items():
        table_entries.append((h, payload_start + len(payload)))
        payload.extend(raw)
    guid_offset = payload_start + len(payload)
    payload.extend(struct.pack('<Q', 0))  # empty GUID array

    buf = bytearray(savefile.TABLE_START)
    struct.pack_into('<I', buf, 0, savefile.HEADER_MAGIC)
    for h, off in table_entries:
        buf.extend(struct.pack('<II', h, off))
    buf.extend(struct.pack('<II', savefile.SAVE_TYPE_HASH, guid_offset))
    buf.extend(payload)
    return bytes(buf)


def _u32_array(values):
    return struct.pack('<I', len(values)) + struct.pack(f'<{len(values)}I', *values)


def _vec2_array(pairs):
    data = [v for pair in pairs for v in pair]
    return struct.pack('<I', len(pairs)) + struct.pack(f'<{len(data)}f', *data)


def _vec3_array(triples):
    data = [v for triple in triples for v in triple]
    return struct.pack('<I', len(triples)) + struct.pack(f'<{len(data)}f', *data)


def test_user_markers_empty_when_missing():
    buf = _build_save({})
    table, _ = savefile.read_table(buf)
    assert savefile.user_markers(buf, table) == {'stamps': [], 'pins': []}


def test_user_markers_skips_invalid_stamps_and_pins():
    invalid = 2117934662
    sword = 3003144307
    skull = 807932029
    sky = 2970115128
    depths = 4028849549
    red = 1847234945
    light_blue = 23488817

    buf = _build_save({
        savefile.STAMP_ICON_HASH: _u32_array([sword, invalid, skull]),
        savefile.STAMP_LAYER_HASH: _u32_array([sky, depths, depths]),
        # Slot 1 has leftover coords after deletion; must still be skipped
        savefile.STAMP_POS_HASH: _vec2_array([(100.25, -200.5), (999.0, 999.0), (-300.0, 400.75)]),
        savefile.PIN_COLOR_HASH: _u32_array([red, invalid, light_blue]),
        savefile.PIN_POS_HASH: _vec3_array([(1.5, -200.25, 3.5), (50.0, 60.0, 70.0), (10.0, 800.0, -20.0)]),
    })
    table, _ = savefile.read_table(buf)
    res = savefile.user_markers(buf, table)
    assert res == {
        'stamps': [
            {'icon': 'sword', 'layer': 'sky', 'x': 100.2, 'z': -200.5},
            {'icon': 'skull', 'layer': 'depths', 'x': -300.0, 'z': 400.8},
        ],
        'pins': [
            {'color': 'red', 'x': 1.5, 'y': -200.2, 'z': 3.5},
            {'color': 'light_blue', 'x': 10.0, 'y': 800.0, 'z': -20.0},
        ],
    }


def test_parse_includes_user_markers(tmp_path):
    sword = 3003144307
    ground = 613744949
    buf = _build_save({
        savefile.STAMP_ICON_HASH: _u32_array([sword]),
        savefile.STAMP_LAYER_HASH: _u32_array([ground]),
        savefile.STAMP_POS_HASH: _vec2_array([(12.0, -34.0)]),
    })
    p = tmp_path / 'progress.sav'
    p.write_bytes(buf)
    parsed = savefile.parse(p, {})
    assert parsed['user_markers'] == {
        'stamps': [{'icon': 'sword', 'layer': 'surface', 'x': 12.0, 'z': -34.0}],
        'pins': [],
    }

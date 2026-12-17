import os

import pytest

from filecache import FileCache


class Counter:
    """A compute function that counts its calls and returns the file's text."""

    def __init__(self):
        self.calls = 0

    def __call__(self, path):
        self.calls += 1
        return path.read_text()


def test_unchanged_file_is_read_once(tmp_path):
    f = tmp_path / 'slot.sav'
    f.write_text('one')
    compute = Counter()
    cache = FileCache(compute)

    results = [cache.get(f) for _ in range(3)]

    assert results == ['one', 'one', 'one']
    assert compute.calls == 1


def test_a_new_size_is_read_again(tmp_path):
    f = tmp_path / 'slot.sav'
    f.write_text('one')
    compute = Counter()
    cache = FileCache(compute)
    cache.get(f)
    f.write_text('three')

    assert cache.get(f) == 'three'
    assert compute.calls == 2


def test_a_new_modification_time_is_read_again(tmp_path):
    f = tmp_path / 'slot.sav'
    f.write_text('one')
    compute = Counter()
    cache = FileCache(compute)
    cache.get(f)
    f.write_text('two')  # same size
    st = f.stat()
    os.utime(f, ns=(st.st_atime_ns, st.st_mtime_ns + 1_000_000))

    assert cache.get(f) == 'two'
    assert compute.calls == 2


def test_each_file_has_its_own_entry(tmp_path):
    a, b = tmp_path / 'a.sav', tmp_path / 'b.sav'
    a.write_text('a')
    b.write_text('b')
    compute = Counter()
    cache = FileCache(compute)

    assert [cache.get(a), cache.get(b), cache.get(a), cache.get(b)] == ['a', 'b', 'a', 'b']
    assert compute.calls == 2


def test_a_failed_read_is_not_kept(tmp_path):
    f = tmp_path / 'slot.sav'
    f.write_text('torn')
    answers = iter([ValueError('torn read'), 'whole'])

    def compute(path):
        answer = next(answers)
        if isinstance(answer, Exception):
            raise answer
        return answer

    cache = FileCache(compute)

    with pytest.raises(ValueError):
        cache.get(f)
    assert cache.get(f) == 'whole'


def test_a_missing_file_raises(tmp_path):
    cache = FileCache(Counter())

    with pytest.raises(FileNotFoundError):
        cache.get(tmp_path / 'missing.sav')

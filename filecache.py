"""What was read from a file, kept until the file changes.

The page asks for the save slots every few seconds; reading and decoding every slot's save each time costs far more
than checking whether the files changed."""

import threading
from pathlib import Path


class FileCache:
    """compute(path) per file, done again only when the file's modification time or size changes. A failed compute
    raises and keeps nothing, so the next get tries again (the game may have been writing the file)."""

    def __init__(self, compute):
        self._compute = compute
        self._lock = threading.Lock()
        self._entries = {}

    def get(self, path):
        path = Path(path)
        st = path.stat()
        key = (st.st_mtime_ns, st.st_size)
        with self._lock:
            hit = self._entries.get(path)
        if hit and hit[0] == key:
            return hit[1]
        value = self._compute(path)
        with self._lock:
            self._entries[path] = (key, value)
        return value

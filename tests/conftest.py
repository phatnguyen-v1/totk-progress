"""The modules sit in the repository's root. Run with: python -m pytest tests (needs pytest; no game files or saves)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

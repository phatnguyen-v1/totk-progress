"""Writes the exe's Properties -> Details (name, version) for PyInstaller's --version-file, from paths.VERSION.
Code signing checks the product name and version (docs/code-signing.md). build_exe.bat runs it:

    python tools/version_info.py build/version_info.txt
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from paths import VERSION  # noqa: E402

NAME = 'TotK Progress Map'


def render(version):
    numbers = tuple(int(n) for n in version.split('-')[0].split('.')) + (0,)
    texts = {
        'ProductName': NAME,
        'ProductVersion': version,
        'FileDescription': NAME,
        'FileVersion': version,
        'InternalName': 'TotKProgressMap',
        'OriginalFilename': 'TotKProgressMap.exe',
        'LegalCopyright': 'Copyright (c) 2026 phatnguyen-v1, MIT License',
    }
    strings = ', '.join(f'StringStruct({k!r}, {v!r})' for k, v in texts.items())
    return (f'VSVersionInfo(ffi=FixedFileInfo(filevers={numbers}, prodvers={numbers}), kids=[\n'
            f"  StringFileInfo([StringTable('040904B0', [{strings}])]),\n"
            f"  VarFileInfo([VarStruct('Translation', [0x0409, 0x04B0])])])\n")


if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(render(VERSION), encoding='utf-8')

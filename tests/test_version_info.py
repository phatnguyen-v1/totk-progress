"""The exe's name and version details (tools/version_info.py), in the form PyInstaller reads."""
import importlib.util
from pathlib import Path

import pytest

SPEC = importlib.util.spec_from_file_location(
    'version_info', Path(__file__).resolve().parent.parent / 'tools' / 'version_info.py')
version_info = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(version_info)


@pytest.mark.parametrize('version, numbers', [('1.10.1', '(1, 10, 1, 0)'), ('2.0.0-beta.1', '(2, 0, 0, 0)')])
def test_version_in_numbers_and_text(version, numbers):
    text = version_info.render(version)
    assert f'filevers={numbers}, prodvers={numbers}' in text
    assert f"StringStruct('ProductVersion', '{version}')" in text
    assert "StringStruct('ProductName', 'TotK Progress Map')" in text

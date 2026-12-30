import argparse
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright
from portable import ROOT, TITLE, exercise, offline_session, require, restore

sys.path.insert(0, str(ROOT/'tools'))
from distribution import ARCHIVE, CHECKSUMS, checksum
from install import install


def verify(options):
    with tempfile.TemporaryDirectory(prefix='游戏 # @ ') as tmp, sync_playwright() as driver:
        root = Path(tmp)
        profile = root/'profile'
        area = root/'release'
        folder = area/TITLE
        install(options.previous, root)
        with offline_session(driver, options, profile) as page:
            saved = exercise(page, folder)
            previous = page.locator('#build').evaluate('el => el.lastChild.textContent.trim()')
        extra = folder/'profile.json'
        extra.write_bytes(b'{}')
        install(options.archive, root)
        require(extra.read_bytes() == b'{}', 'Upgrade removed an extra file')
        require(checksum(area/ARCHIVE) == checksum(options.archive) == (area/CHECKSUMS).read_bytes(),
                'Upgrade left mismatched release files')
        with offline_session(driver, options, profile) as page:
            restore(page, folder, saved)
            current = page.locator('#build').evaluate('el => el.lastChild.textContent.trim()')
        print('PASS', previous, 'to', current, 'with saved match and player file', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('previous', type=Path)
    parser.add_argument('archive', type=Path, nargs='?', default=ROOT/'target/archive'/ARCHIVE)
    parser.add_argument('--browser', default='chrome', choices=['chrome', 'msedge', 'chromium'])
    parser.add_argument('--timeout', type=int, default=180)
    parser.add_argument('--swiftshader', action='store_true')
    verify(parser.parse_args())

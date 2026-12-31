import json
import plistlib
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[2]
TITLE = 'PolyU Battleground'
BUNDLE = 'io.github.ottonicolo.polyu-battleground'
EXECUTABLE = 'PolyUBattleground'
OFFICIAL = 'https://ottonicolo.github.io/PolyU-Battleground/'
MINIMUM = '12.0'
ARCHS = ('arm64', 'x86_64')


def run(*command):
    subprocess.run(command, cwd=ROOT, check=True)


def make_icon(tmp, resources):
    icons = tmp / 'PolyU.iconset'
    icons.mkdir()
    run('node', '-e', """
const sharp=require('sharp')
const path=require('node:path')
const jobs=[]
for(const n of [16,32,128,256,512]){
  for(const scale of [1,2]){
    const file='icon_'+n+'x'+n+(scale===2?'@2x':'')+'.png'
    jobs.push(sharp('site/icon.svg',{density:1200}).resize(n*scale).png().toFile(path.join(process.argv[1],file)))
  }
}
Promise.all(jobs).catch(error=>{console.error(error);process.exitCode=1})
""", icons)
    run('iconutil', '-c', 'icns', icons, '-o', resources / 'PolyU.icns')


def build(tmp):
    app = tmp / (TITLE + '.app')
    contents = app / 'Contents'
    binary = contents / 'MacOS' / EXECUTABLE
    binary.parent.mkdir(parents=True)
    resources = contents / 'Resources'
    resources.mkdir()
    make_icon(tmp, resources)
    version = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
    info = dict(CFBundleName=TITLE, CFBundleDisplayName=TITLE, CFBundleIdentifier=BUNDLE,
                CFBundleExecutable=EXECUTABLE, CFBundleInfoDictionaryVersion='6.0',
                CFBundleIconFile='PolyU.icns', CFBundlePackageType='APPL',
                CFBundleVersion=version, CFBundleShortVersionString=version,
                CFBundleDevelopmentRegion='en', LSMinimumSystemVersion=MINIMUM,
                LSApplicationCategoryType='public.app-category.games', LSUIElement=True)
    (contents / 'Info.plist').write_bytes(plistlib.dumps(info))
    for arch in ARCHS:
        run('xcrun', '--sdk', 'macosx', 'swiftc', '-swift-version', '6', '-Osize',
            '-target', f'{arch}-apple-macos{MINIMUM}', '-module-name', EXECUTABLE,
            '-file-prefix-map', f'{ROOT}=.', '-debug-prefix-map', f'{ROOT}=.',
            '-Xlinker', '-no_adhoc_codesign', 'tools/mac/main.swift', '-o', tmp / arch)
        run('strip', '-S', '-x', tmp / arch)
    run('lipo', '-create', *(tmp / arch for arch in ARCHS), '-output', binary)
    run('codesign', '--force', '--sign', '-', '--timestamp=none', app)
    return app


def matches_entry(url, entry):
    if not entry.is_file():
        return url == OFFICIAL
    parts = urlsplit(url)
    if parts.scheme != 'file' or parts.netloc or parts.query or parts.fragment:
        return False
    path = Path(unquote(parts.path))
    return path.is_absolute() and path.is_file() and path.samefile(entry)


def verify(app):
    binary = app / 'Contents' / 'MacOS' / EXECUTABLE
    found = subprocess.check_output(['lipo', '-archs', binary], text=True).split()
    if set(found) != set(ARCHS):
        raise ValueError(f'Unexpected architectures {found}')
    run('codesign', '--verify', '--all-architectures', '--strict', app)
    if b'/Users/' in binary.read_bytes():
        raise ValueError('Unexpected build path in executable')
    entry = app.parent / 'release' / TITLE / 'Start.html'
    for flag in ('--check-only', '--check-entry'):
        result = subprocess.check_output([binary, flag], text=True, cwd=ROOT).strip()
        if not matches_entry(result, entry):
            raise RuntimeError(f'{flag} returned an unexpected entry')


def main():
    target = ROOT / (TITLE + '.app')
    if target.is_symlink():
        raise FileExistsError(target.name)
    if target.exists():
        current = plistlib.loads((target / 'Contents' / 'Info.plist').read_bytes())
        if current.get('CFBundleIdentifier') != BUNDLE:
            raise FileExistsError(target.name)
    with tempfile.TemporaryDirectory(prefix='.launcher-@ # ', dir=ROOT) as work:
        tmp = Path(work)
        app = build(tmp)
        verify(app)
        local = tmp / 'release' / TITLE / 'Start.html'
        local.parent.mkdir(parents=True)
        local.write_text('<!doctype html><title>PolyU Battleground</title>', encoding='utf-8')
        verify(app)
        old = tmp / 'previous.app'
        if target.exists():
            target.rename(old)
        try:
            app.rename(target)
            verify(target)
        except BaseException:
            if target.exists():
                target.rename(app)
            if old.exists():
                old.rename(target)
            raise
    print(f'{target.name}  universal2  signature and both entry points verified')


if __name__ == '__main__':
    main()

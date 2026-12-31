import argparse
import json
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright
from player import local_site, root

NAMES = ('kai', 'idris', 'raj', 'ellis', 'rin', 'nia', 'tara', 'ada', 'panda', 'red-panda',
         'dog', 'cat', 'fox', 'rabbit', 'wolf', 'ox', 'sheep', 'lion', 'tiger', 'koala')
GROUPS = {'all': range(20), 'humans': range(8), 'leads': (8, 9, 0, 4), 'animals-a': range(8, 14), 'animals-b': range(14, 20)}

GALLERY = """
const sharp=require('sharp'), fs=require('node:fs')
const data=JSON.parse(fs.readFileSync(0,'utf8'))
async function gallery(){
  for(const [view,list] of Object.entries(data.shots)){
    const width=342,height=434,cols=list.length%4?3:4,batches=[]
    for(let i=0;i<list.length;i++){
      const img=sharp(list[i]).removeAlpha()
      const stats=await img.stats()
      if(Math.max(...stats.channels.map(c=>c.stdev))<9)throw Error('Insufficient detail in '+list[i])
      const input=await img.resize(width,height,{fit:'contain',background:'#0e1722'}).png().toBuffer()
      batches.push({input,left:i%cols*width,top:Math.floor(i/cols)*height})
    }
    await sharp({create:{width:width*cols,height:height*Math.ceil(list.length/cols),channels:3,background:'#0e1722'}})
      .composite(batches).png().toFile(data.prefix+view+'.png')
  }
}
gallery().catch(e=>{console.error(e);process.exitCode=1})
"""


def click(page, selector):
    page.locator(selector).click()


def check(ok, message):
    if not ok:
        raise AssertionError(message)


def inspect(page, out, group, failures, standard=False):
    mirror = page.locator('#mirror')
    click(page, '#store')
    page.locator('#suitLoading').wait_for(state='hidden')
    page.locator('#mirror[data-ready=true]').wait_for()
    check(mirror.evaluate('e=>e.width>250 && e.height>360'), 'Mirror has an invalid size')
    shots = {'front': [], 'turn': [], 'back': [], 'pose': []}
    hashes = set()
    for face in GROUPS[group]:
        code = NAMES[face]
        hat = 0 if standard else face % 8
        click(page, '[data-category=face]')
        check(page.locator('[data-kind=face]').count() == len(NAMES), 'Character list is incomplete')
        click(page, f'[data-kind=face][data-choice="{face}"]')
        click(page, '[data-category=head]')
        check(page.locator('[data-kind=head]').count() == 8, 'Headgear list is incomplete')
        click(page, f'[data-kind=head][data-choice="{hat}"]')
        for angle, category in [('turn', None), ('back', 'pack'), ('pose', 'sets'), ('front', 'face')]:
            if category:
                click(page, f'[data-category={category}]')
            page.locator(f'#mirror[data-ready=true][data-face="{face}"][data-hat="{hat}"]').wait_for()
            check(not failures, failures[:4])
            item = out / f'{face:02}-{code}-{angle}.png'
            image = mirror.screenshot(path=item, animations='disabled')
            signature = hash(image)
            check(signature not in hashes and len(image) > 3500, f'Repeated or empty mirror {code} {angle}')
            hashes.add(signature)
            shots[angle].append(str(item))
        if face == 5:
            click(page, '[data-category=head]')
            click(page, '[data-kind=head][data-choice="4"]')
            click(page, '[data-category=face]')
            page.locator('#mirror[data-ready=true][data-face="5"][data-hat="4"]').wait_for()
            detail = mirror.screenshot(path=out / '05-nia-unmasked.png', animations='disabled')
            check(len(detail) > 3500 and hash(detail) not in hashes, 'Missing unmasked portrait')
            hashes.add(hash(detail))
        print(f'{code} · headgear {hat} · front, side, back and standing view', flush=True)
    click(page, '#exitStore')
    page.locator('#outfitter').wait_for(state='hidden')
    check(not failures, failures[:4])
    return shots


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--site', type=Path, default=root / 'target' / 'web')
    parser.add_argument('--out', type=Path, default=root / 'target' / 'animal-portraits')
    parser.add_argument('--group', choices=list(GROUPS), default='all')
    parser.add_argument('--timeout', type=int, default=300)
    parser.add_argument('--standard', action='store_true')
    parser.add_argument('--density', type=float, default=1)
    args = parser.parse_args()
    folder, out = args.site.resolve(), args.out.resolve()
    check((folder / 'index.html').is_file(), f'Missing built desktop site at {folder}')
    out.mkdir(parents=True, exist_ok=True)
    flags = ['--mute-audio', '--disable-background-networking', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    failures = []
    with local_site(None, folder) as url, sync_playwright() as driver:
        browser = driver.chromium.launch(headless=True, args=flags)
        page = browser.new_page(viewport={'width': 1440, 'height': 900}, device_scale_factor=args.density, service_workers='block')
        page.set_default_timeout(args.timeout * 1000)
        page.on('pageerror', lambda e: failures.append(str(e)[:520]))
        page.on('console', lambda m: failures.append(m.text[:950]) if m.type == 'error' else None)
        page.on('response', lambda r: failures.append((r.status, r.url)) if r.status >= 400 else None)
        try:
            page.goto(url, wait_until='domcontentloaded')
            page.locator('body[data-loaded=true]').wait_for(state='attached')
            shots = inspect(page, out, args.group, failures, args.standard)
        except Exception:
            print(failures[:8], flush=True)
            page.screenshot(path=out / f'{args.group}-error.png', timeout=10000)
            raise
        finally:
            browser.close()
    data = {'prefix': str(out / (args.group + '-')), 'shots': shots}
    subprocess.run(['node', '-e', GALLERY], input=json.dumps(data), cwd=root, text=True, check=True)
    print('PASS', args.group, len(GROUPS[args.group]) * 4 + int(5 in GROUPS[args.group]), 'wardrobe views', flush=True)


if __name__ == '__main__':
    main()

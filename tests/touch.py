import argparse
import json
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://bayfront.invalid/'
LANGUAGES = ('en', 'zh-Hans', 'zh-Hant')
SIZES = [(320, 568), (568, 320), (375, 667), (390, 844), (844, 390), (932, 430), (768, 1024), (1024, 768)]


def require(value, message):
    if not value:
        raise AssertionError(message)


def wait(page, selector):
    page.locator(selector).wait_for(state='visible')


def viewport(page, width, height):
    page.set_viewport_size({'width': width, 'height': height})
    page.wait_for_function('([x,y])=>innerWidth===x&&innerHeight===y', arg=[width, height])
    page.wait_for_function('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')


def capture(page, directory, name):
    if directory:
        page.screenshot(path=directory / (name + '.png'))


def layout(page):
    return page.evaluate("""()=>{
        const controls=[...document.querySelectorAll('#touch button,#stick')].filter(e=>e.offsetWidth>0)
        const issues=[]
        for(const el of controls){
            const r=el.getBoundingClientRect()
            const center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
            if(!el.contains(center)||r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight)
                issues.push('inaccessible '+el.id)
            for(const info of document.querySelectorAll('.vitals,.rounds,#prompt,#tips,#news')){
                if(!info.offsetWidth)continue
                const b=info.getBoundingClientRect()
                const x=Math.max(b.left,Math.min(b.right,r.x+r.width/2))
                const y=Math.max(b.top,Math.min(b.bottom,r.y+r.height/2))
                if(Math.hypot(x-r.x-r.width/2,y-r.y-r.height/2)<Math.min(r.width,r.height)/2-4)
                    issues.push(el.id+' covers '+(info.id||info.className))
            }
        }
        for(const id of ['tips','prompt','task']){
            const el=document.getElementById(id),r=el.getBoundingClientRect()
            if(el.offsetWidth&&(r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1))
                issues.push(id+' outside screen')
        }
        return issues
    }""")


class Fingers:
    def __init__(self, page):
        self.page = page
        self.session = page.context.new_cdp_session(page)
        self.points = []

    def point(self, selector):
        r = self.page.locator(selector).bounding_box()
        require(r, 'Missing ' + selector)
        return (r['x'] + r['width']/2, r['y'] + r['height']/2)

    def send(self, event):
        self.session.send('Input.dispatchTouchEvent', {'type': event, 'touchPoints': self.points})

    def place(self, *targets):
        for target in targets:
            x, y = self.point(target) if isinstance(target, str) else target
            self.points.append({'x': x, 'y': y, 'id': len(self.points)+1})
            self.send('touchStart')

    def slide(self, deltas):
        for index, (x, y) in deltas.items():
            point = self.points[index]
            point['x'] += x
            point['y'] += y
        self.send('touchMove')

    def release(self, cancel=False):
        self.points.clear()
        self.send('touchCancel' if cancel else 'touchEnd')


def exercise(page, out, lang):
    fingers = Fingers(page)
    tap = lambda selector: page.locator(selector).tap()
    ammo = lambda: int(page.locator('#ammo').inner_text())
    gun = lambda: page.locator('#gun').inner_text()
    viewport(page, 320, 568)
    page.locator('#language').select_option(lang)
    require(page.evaluate('document.documentElement.lang') == lang, 'Language switch failed')
    tap('[data-mode=relay]')
    capture(page, out, lang + '-menu')
    tap('#play')
    wait(page, '#jumpTouch')
    wait(page, '#buyTouch')
    tap('#buyTouch')
    wait(page, '#shop')
    capture(page, out, lang + '-shop')
    tap('#equip')
    wait(page, '#jumpTouch')
    warnings = {}
    for width, height in SIZES:
        viewport(page, width, height)
        key = f'{width}x{height}'
        issues = layout(page)
        if issues:
            warnings[key] = issues
        capture(page, out, f'{lang}-{key}')
    viewport(page, 568, 320)
    fingers.place('#showScore')
    wait(page, '#board .lineup')
    capture(page, out, lang + '-lineup')
    fingers.release()
    page.locator('#board').wait_for(state='hidden')
    if page.locator('#buyTouch').is_visible():
        tap('#jumpTouch')
    page.wait_for_function("()=>document.querySelector('#buyTouch').hidden")
    beacon = page.locator('.beacon').first
    before = beacon.evaluate('e=>e.style.transform')
    fingers.place((300, 152))
    fingers.slide({0: (54, -12)})
    fingers.release()
    page.wait_for_function("s=>document.querySelector('.beacon').style.transform!==s", arg=before)
    tap('#pauseTouch')
    wait(page, '#resume')
    capture(page, out, lang + '-paused')
    tap('#leave')
    wait(page, '#play')
    tap('[data-mode=range]')
    tap('#play')
    wait(page, '#jumpTouch')
    viewport(page, 320, 568)
    wait(page, '#ammo')
    initial = ammo()
    primary = gun()
    require(initial > 0 and primary, 'No initial weapon')
    spread = page.locator('#reticle').evaluate("e=>parseFloat(e.style.getPropertyValue('--spread'))")
    tap('#jumpTouch')
    page.wait_for_function("n=>parseFloat(document.querySelector('#reticle').style.getPropertyValue('--spread'))>n+4",
                           arg=spread)
    tap('#aimTouch')
    wait(page, '#aimTouch.on')
    page.wait_for_function("()=>document.querySelector('#reticle').hidden")
    fingers.place('#stick', (165, 213), '#fireTouch')
    fingers.slide({0: (0, -32), 1: (45, -7)})
    page.wait_for_function("n=>parseInt(document.querySelector('#ammo').textContent)<n", arg=initial)
    require(page.locator('#stick i').evaluate("e=>new DOMMatrixReadOnly(getComputedStyle(e).transform).m42< -10"),
            'Movement input missing')
    capture(page, out, lang + '-multi')
    fingers.release()
    page.wait_for_function("()=>!document.querySelector('#fireTouch').classList.contains('on')&&"
                           "!document.querySelector('#stick i').style.transform")
    tap('#aimTouch')
    page.wait_for_function("()=>!document.querySelector('#reticle').hidden")
    tap('#reloadTouch')
    wait(page, '#meter')
    page.wait_for_function("n=>parseInt(document.querySelector('#ammo').textContent)===n", arg=initial)
    tap('#swapTouch')
    page.wait_for_function("g=>document.querySelector('#gun').innerText!==g", arg=primary)
    tap('#swapTouch')
    page.wait_for_function("g=>document.querySelector('#gun').innerText===g", arg=primary)
    fingers.place('#showScore')
    wait(page, '#board')
    capture(page, out, lang + '-score')
    fingers.release()
    page.locator('#board').wait_for(state='hidden')
    fingers.place('#stick', '#fireTouch')
    fingers.slide({0: (-22, -12)})
    fingers.release(cancel=True)
    page.wait_for_function("()=>!document.querySelector('#touch button.on')&&!document.querySelector('#stick i').style.transform")
    tap('#pauseTouch')
    wait(page, '#resume')
    viewport(page, 844, 390)
    tap('#resume')
    wait(page, '#fireTouch')
    tap('#pauseTouch')
    wait(page, '#leave')
    tap('#leave')
    wait(page, '#play')
    print(lang, 'PASS', json.dumps(warnings), flush=True)
    return warnings


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--site', type=Path, default=ROOT / 'site')
    parser.add_argument('--screens', type=Path)
    parser.add_argument('--strict', action='store_true')
    args = parser.parse_args()
    site = args.site.resolve()
    if args.screens:
        args.screens.mkdir(parents=True, exist_ok=True)
    issues, errors = {}, []

    def serve(route):
        url = route.request.url
        path = (site / unquote(urlsplit(url).path).lstrip('/')).resolve()
        if not url.startswith(ORIGIN) or not path.is_relative_to(site) or not path.is_file():
            errors.append('Unexpected request ' + path.name)
            route.abort()
        else:
            route.fulfill(path=path)

    with sync_playwright() as playwright:
        flags = ['--mute-audio']
        if sys.platform == 'darwin':
            flags.append('--use-angle=metal')
        browser = playwright.chromium.launch(channel='chrome', headless=True, args=flags)
        try:
            page = browser.new_page(viewport={'width': 320, 'height': 568}, has_touch=True,
                                    is_mobile=True, service_workers='block')
            page.on('console', lambda m: errors.append(m.text[:200]) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append(str(e)[:200]))
            page.route('**/*', serve)
            page.goto(ORIGIN + 'index.html')
            wait(page, 'body[data-loaded=true]')
            page.set_default_timeout(7000)
            for lang in LANGUAGES:
                result = exercise(page, args.screens, lang)
                if result:
                    issues[lang] = result
            require(not errors, str(errors))
            if args.strict:
                require(not issues, str(issues))
        except BaseException:
            capture(page, args.screens, 'failure')
            print(errors, flush=True)
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    main()

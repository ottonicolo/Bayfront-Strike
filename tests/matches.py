from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,json,sys,time,tempfile,zipfile

parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:47836/')
parser.add_argument('--archive',type=Path)
parser.add_argument('--output',type=Path,default=Path('test-output/matches'))
parser.add_argument('--modes',nargs='+',choices=['range','clash','relay'],default=['range','clash','relay'])
args=parser.parse_args()
args.output.mkdir(exist_ok=True,parents=True)
with tempfile.TemporaryDirectory() as work,sync_playwright() as pw:
    location=args.url
    if args.archive:
        with zipfile.ZipFile(args.archive) as archive:archive.extractall(work)
        location=(Path(work)/'Bayfront Strike'/'开始.html').as_uri()
    b=pw.chromium.launch(headless=True,channel='chrome',args=['--mute-audio']+(['--use-angle=metal'] if sys.platform=='darwin' else []))
    p=b.new_page(viewport={'width':1280,'height':720},offline=bool(args.archive))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda e:errors.append(e.text[:280]) if e.type=='error' else None)
    p.goto(location)
    p.locator('body[data-loaded=true]').wait_for(timeout=100000)
    def saved():
        return p.evaluate("JSON.parse(localStorage.getItem('bayfront-strike.profile.v1'))")
    def state():return p.get_attribute('body','data-state')
    def snap(name):p.screenshot(path=args.output/(name+'.png'))
    for i,mode in enumerate(args.modes):
        if i:p.locator('#following').click()
        p.locator('[data-mode='+mode+']').click()
        p.select_option('#level','normal')
        start=time.monotonic()
        p.locator('#play').click()
        p.locator('body[data-state=playing]').wait_for(timeout=5000)
        if mode=='relay':p.keyboard.press('Space')
        p.keyboard.down('w')
        p.wait_for_timeout(1080)
        p.keyboard.up('w')
        p.mouse.down()
        p.wait_for_timeout(1050)
        p.mouse.up()
        p.keyboard.press('r')
        p.wait_for_timeout(710)
        snap(mode+'-active')
        p.wait_for_timeout(2900)
        if args.archive:
            s=saved()
            assert s['match']['time']>=5 and s['match']['actors'][0]['fired']>0
        previous=''
        goal=time.monotonic()+dict(relay=910,clash=370,range=130)[mode]
        while state()=='playing' and time.monotonic()<goal:
            current=p.evaluate("['blue','red','targetLine'].map(id=>document.getElementById(id).textContent).join(' / ')")
            if current!=previous:
                print(mode,round(time.monotonic()-start,1),current,flush=True)
                previous=current
            if mode=='relay' and p.locator('#spectating').is_visible() and not (args.output/'watching.png').exists():snap('watching')
            if errors:raise AssertionError(errors)
            p.wait_for_timeout(1800)
        assert state()=='summary',state()
        snap(mode+'-summary')
        print(mode,'complete',round(time.monotonic()-start,1),p.locator('#summary').inner_text().replace('\n',' '),flush=True)
        if args.archive:
            s=saved()
            assert s['match'] is None and s['stats']['byMode'][mode]['matches']==1
        p.locator('#home').click()
        assert state()=='menu' and not p.locator('#continue').is_visible()
    if args.archive:
        p.reload()
        p.locator('body[data-loaded=true]').wait_for(timeout=50000)
        p.locator('#career').click()
        snap('career')
        after=saved()
        assert after['stats']==s['stats'] and after['match'] is None
        print(json.dumps(after['stats']),flush=True)
    else:
        assert p.evaluate('!localStorage.length&&!sessionStorage.length')
    assert not errors,errors
    b.close()

from pathlib import Path
from urllib.parse import urlsplit
import argparse,json,subprocess,sys
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--url')
parser.add_argument('--output',type=Path,default=root/'test-output'/'languages')
args=parser.parse_args()
if args.url:
    parsed=urlsplit(args.url)
    if parsed.hostname not in ('localhost','127.0.0.1','::1') or parsed.scheme!='http' or parsed.query or parsed.fragment:
        parser.error('Use a local HTTP URL without query parameters or fragments')
args.output.mkdir(exist_ok=True,parents=True)
result={'passed':False,'checks':[],'errors':[]}
translations={
    'en':('Enter','Resume','Walking','Flying','Credits','Keys','Controls','Forward set to E'),
    'zh-Hans':('进入','继续','步行','飞行','来源','键位','操作','前进已设为 E'),
    'zh-Hant':('進入','繼續','步行','飛行','來源','按鍵','操作','前進已設為 E')
}

def check(value,label):
    if not value:raise AssertionError(label)
    result['checks'].append(label)
    print(label,flush=True)

def exercise(browser,url,mobile):
    kind='touch' if mobile else 'desktop'
    size={'width':393,'height':852} if mobile else {'width':1230,'height':805}
    page=browser.new_page(viewport=size,locale='zh-CN',is_mobile=mobile,has_touch=mobile)
    page.on('pageerror',lambda e:result['errors'].append(str(e)))
    loc=page.locator
    select=loc('#language')
    def load(suffix=''):
        page.goto(url+suffix,wait_until='domcontentloaded',timeout=45000)
        loc('#enter').wait_for(state='visible',timeout=90000)
    def text(selector):
        return loc(selector).inner_text().strip()
    def click(selector):
        if mobile:loc(selector).tap()
        else:loc(selector).click()
    load()
    check(select.input_value()=='en' and text('#enter')=='Enter',kind+' defaults to English even with a Chinese browser locale')
    check(loc('#language option').all_text_contents()==['English','简体中文','繁體中文'],kind+' language choices')
    for lng,(entry,resume,walking,flying,credits,keys,touch,changed) in translations.items():
        name=kind+' '+lng
        select.select_option(lng)
        check(loc('html').get_attribute('lang')==lng and text('#enter')==entry and text('#info')==credits,name+' menu')
        check(page.evaluate('localStorage.getItem("openpolyu.lang")')==lng,name+' stored language')
        page.screenshot(path=args.output/(name.replace(' ','-')+'.png'))
        click('#help')
        check(text('#instructions h2:visible')==(touch if mobile else keys),name+' controls')
        if not mobile:
            check(loc('[data-action]').count()==13,name+' complete key list')
            click('[data-action=KeyW]')
            page.keyboard.press('e')
            check(text('#keyStatus')==changed and text('[data-action=KeyW]')=='E',name+' binding confirmation')
            click('#resetKeys')
        click('dialog form button')
        click('#info')
        check(text('#credits h2')==credits and loc('#credits a').count()==4,name+' credits')
        click('dialog form button')
    select.select_option('en')
    for width in [280,300,320,355,370,372,390,405,406,418,452,460,461,540,541,670,720,721,820,1050]:
        page.set_viewport_size({'width':width,'height':600})
        valid=page.evaluate("""()=>{
            const rect=name=>document.querySelector(name).getBoundingClientRect()
            return rect('.brand').right<rect('nav').left && rect('nav').right<=innerWidth &&
              rect('footer').right<=innerWidth && rect('#panel').bottom<rect('footer').top
        }""")
        if not valid:raise AssertionError(kind+' menu overlaps at '+str(width))
    check(True,kind+' layout at 20 viewport widths')
    page.set_viewport_size(size)
    select.select_option('zh-Hant')
    load()
    check(select.input_value()=='zh-Hant' and text('#enter')=='進入',kind+' saved language on revisit')
    load('?lang=en')
    check(select.input_value()=='en' and text('#enter')=='Enter',kind+' URL language override')
    for lng,(entry,resume,walking,flying,*_) in translations.items():
        select.select_option(lng)
        click('#enter')
        loc('#hud').wait_for(state='visible',timeout=5000)
        page.wait_for_function("v=>document.querySelector('#mode').textContent===v",arg=walking,timeout=5000)
        check(text('#mode')==walking,kind+' '+lng+' walking')
        page.keyboard.press('Space')
        page.keyboard.press('Space')
        page.wait_for_function("v=>document.querySelector('#mode').textContent===v",arg=flying,timeout=5000)
        check(text('#mode')==flying,kind+' '+lng+' flight')
        if mobile:click('#pause')
        else:page.keyboard.press('Escape')
        loc('#enter').wait_for(state='visible',timeout=5000)
        check(text('#enter')==resume,kind+' '+lng+' resume')
        click('#home')
    page.close()

server=None
try:
    url=args.url
    if not url:
        server=subprocess.Popen([sys.executable,'tools/serve.py','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
        url=server.stdout.readline().strip()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
        try:
            for mobile in [False,True]:exercise(browser,url,mobile)
            check(not result['errors'],'No page errors')
            result['passed']=True
        finally:browser.close()
finally:
    if server:
        server.terminate()
        server.wait(timeout=10)
    (args.output/'languages.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')

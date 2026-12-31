from picker import choose
import argparse
from contextlib import nullcontext
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright
from player import check, local_site, root

LANGUAGES = {
    'en': ('PolyU Battleground', 'Play on a computer with a keyboard and mouse.', 'Copy link', 'Link copied'),
    'zh-Hans': ('理大战场', '请在电脑上使用键鼠游玩。', '复制链接', '已复制链接'),
    'zh-Hant': ('理大戰場', '請在電腦上使用鍵盤和滑鼠遊玩。', '複製連結', '已複製連結')
}
DEVICES = [
    ('phone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
     [(320, 568), (568, 320), (390, 844), (844, 390)]),
    ('android', 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
     [(360, 640), (640, 360), (430, 932), (932, 430)]),
    ('tablet', 'Mozilla/5.0 (Linux; Android 14; SM-X810) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
     [(800, 1280), (1280, 800)]),
    ('ipad', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',
     [(768, 1024), (1024, 768), (1024, 1366), (1366, 1024)])
]
ASSETS = {'lobby.js', 'style.css', 'display.woff2', 'badge.woff2', 'label.woff2', 'cjk.woff2',
          'icon.svg', 'panda.webp', 'wordmark.svg', 'wordmark-zh.svg'}
SETUP = """(()=>{
    window.audit={calls:[],copied:'',deny:false}
    const old=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){
        window.audit.calls.push(type)
        return old.call(this,type,...args)
    }
    for(const key of ['WebSocket','RTCPeerConnection']){
        if(window[key])window[key]=new Proxy(window[key],{construct(){
            window.audit.calls.push(key)
            throw new Error('No game connection expected')
        }})
    }
    Object.defineProperty(navigator,'clipboard',{value:{async writeText(value){
        if(window.audit.deny)throw new Error('No clipboard')
        window.audit.copied=value
    }}})
})()"""
LAYOUT = """async()=>{
    await document.fonts.ready
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    const issues=[]
    for(const selector of ['.solo img','.lang','h1','.titleArt','#promo p','#promoCopy','#promoLink']){
        const el=document.querySelector(selector)
        if(el.hidden)continue
        const r=el.getBoundingClientRect()
        if(!r.width||!r.height||r.x< -1||r.y< -1||r.right>innerWidth+1||r.bottom>innerHeight+1)
            issues.push([selector,Math.round(r.x),Math.round(r.y),Math.round(r.right),Math.round(r.bottom)])
        if(el.matches('.lang,button,input')){
            const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
            if(!el.contains(hit)||r.height<43)issues.push([selector,'tap'])
        }
    }
    if(document.querySelector('.lang').getBoundingClientRect().bottom>document.querySelector('h1').getBoundingClientRect().top)
        issues.push(['header','title'])
    const title=document.getElementById('wordmark')
    if(title.textContent!=='PolyU Battleground'||[...title.querySelectorAll('b')].map(e=>e.textContent).join('')!=='PUBg')
        issues.push(['brand'])
    if(getComputedStyle(title).getPropertyValue('--load-progress').trim()!=='100%')issues.push(['brand progress'])
    if(document.querySelectorAll('#wordmark').length!==1||getComputedStyle(title).color!=='rgb(255, 105, 66)'||
        [...title.querySelectorAll('b')].some(e=>getComputedStyle(e).color!=='rgb(160, 35, 55)'))
        issues.push(['brand colors'])
    const lang=document.documentElement.lang,cn=getComputedStyle(document.querySelector('.hanTitle'))
    if(!getComputedStyle(title).backgroundImage.includes('/wordmark.svg')||(lang==='en'?cn.display!=='none':
        !cn.backgroundImage.includes('/wordmark-zh.svg')||parseFloat(cn.backgroundPositionY)!==(lang==='zh-Hant'?100:0)))
        issues.push(['brand image',lang])
    const rows=[...document.querySelectorAll('.titleArt>span')].filter(el=>el.getClientRects().length)
    if(rows.length!==(lang==='en'?1:2)||rows.some(el=>getComputedStyle(el).clipPath!=='none'))
        issues.push(['unfinished brand',lang])
    if(lang!=='en'){
        const banner=document.querySelector('.hanTitle').getBoundingClientRect(),subtitle=title.getBoundingClientRect()
        if(banner.bottom>subtitle.top+1||subtitle.width<banner.width*.4)
            issues.push(['stacked title',lang,Math.round(banner.width),Math.round(subtitle.width)])
    }
    const portraits=document.getElementById('portraits')
    if(document.body.dataset.cover||portraits?.getClientRects().length||document.querySelector('.titleArt.proof'))
        issues.push(['desktop cover on promo'])
    if(!getComputedStyle(document.getElementById('front')).backgroundImage.includes('/covers/panda.webp'))issues.push(['poster'])
    if(document.querySelector('canvas,#client,#play,#store,#online,#overlay,#hud,#touch,#board,#avatar,#avatarChoice,#species,#speciesChoice,#continue,#progress'))
        issues.push(['game controls'])
    return issues
}"""

def check_url(raw,lang):
    url=urlsplit(raw)
    params=parse_qs(url.query)
    check(url.scheme in ('https','http') and url.fragment=='room=ABCD23YZ', 'Lost room invitation '+raw)
    check(params.get('lang',['en'])==[lang] and params.get('mode')==['coop'] and 'private' not in params, raw)
    check(params.get('animal')==['red-panda'] and params.get('outfit')==['014'], 'Lost character selection '+raw)

def exercise(browser,url,name,agent,sizes,args):
    width,height=sizes[0]
    page=browser.new_page(viewport={'width':width,'height':height}, user_agent=agent, is_mobile=True,
                          has_touch=True,service_workers='block')
    errors,requests,issues=[],[],[]
    page.set_default_timeout(20000)
    page.on('pageerror',lambda e: errors.append(str(e)[:200]))
    page.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
    def restrict(route):
        request=route.request
        ref=urlsplit(request.url)
        source=urlsplit(url)
        asset=ref.path.rsplit('/',1)[-1]
        if request.resource_type=='document' and ref.netloc==source.netloc:
            return route.continue_()
        if ref.scheme=='data':
            return route.continue_()
        if ref.netloc!=source.netloc or asset not in ASSETS or asset=='panda.webp' and not ref.path.endswith('/covers/panda.webp'):
            errors.append('Unexpected request '+request.url)
            return route.abort()
        requests.append(asset)
        route.continue_()
    page.route('**/*',restrict)
    page.add_init_script(SETUP)
    if name=='ipad':
        page.add_init_script("""Object.defineProperties(navigator,{
          platform:{value:'MacIntel'},maxTouchPoints:{value:5},userAgentData:{value:undefined}
        })""")
    try:
        page.goto(url+'?mode=coop&arena=highrise&animal=red-panda&outfit=014&private=ignore#room=ABCD23YZ', wait_until='load')
        page.locator('body[data-state=promo] #promoCopy').wait_for()
        check(page.title()==LANGUAGES['en'][0], 'English default')
        for lang in args.lang:
            title,description,button,copied=LANGUAGES[lang]
            choose(page,'#language',lang)
            check(page.locator('html').get_attribute('lang')==lang and page.title()==title,'Language '+lang)
            check(page.locator('#promo p').text_content()==description and page.locator('#promoAction').text_content()==button, lang)
            for width,height in sizes:
                page.set_viewport_size({'width':width,'height':height})
                page.wait_for_function('s=>innerWidth===s[0]&&innerHeight===s[1]',arg=[width,height])
                faults=page.evaluate(LAYOUT)
                if faults:issues.append([lang,width,height,faults])
                if args.screens and (width,height) in [(320,568),(568,320),(390,844),(768,1024),(1024,768)]:
                    page.screenshot(path=args.screens/f'promo-{name}-{width}x{height}-{lang}.png')
            page.locator('#promoCopy').tap()
            page.wait_for_function("s=>document.getElementById('promoAction').textContent===s",arg=copied)
            check_url(page.evaluate('window.audit.copied'),lang)
        page.evaluate('window.audit.deny=true')
        page.locator('#promoCopy').tap()
        page.locator('#promoLink').wait_for()
        check_url(page.locator('#promoLink').input_value(),args.lang[-1])
        check(not page.evaluate(LAYOUT),'Manual copy layout')
        check(not page.evaluate('window.audit.calls'),'Unexpected graphics or networking')
        check(requests.count('lobby.js')==1 and {'panda.webp','style.css','wordmark.svg'}<=set(requests),str(requests))
        if any(lang.startswith('zh') for lang in args.lang):
            check('wordmark-zh.svg' in requests,str(requests))
        check(page.locator('body').get_attribute('data-entry')=='promo' and
              page.locator('body').get_attribute('data-loaded')=='true','Promo failed to finish')
        check(not errors,str(errors))
        if args.strict:check(not issues,str(issues))
        size=page.evaluate("performance.getEntriesByType('resource').reduce((n,e)=>n+e.encodedBodySize,0)")
        print('PASS ',name,len(sizes)*len(args.lang),'layouts,',len(requests),'resources,',size,'bytes',issues,flush=True)
    except BaseException:
        if args.screens:page.screenshot(path=args.screens/f'failure-{name}.png')
        print('Resources',requests,errors,flush=True)
        raise
    finally:
        page.close()

def hybrid(browser,url):
    agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64; Touch) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'
    page=browser.new_page(user_agent=agent,has_touch=True,is_mobile=False,service_workers='block')
    page.add_init_script("""(()=>{
        const media=window.matchMedia.bind(window)
        window.matchMedia=q=>['(any-pointer: fine)','(any-hover: hover)','(pointer: coarse)'].includes(q)?{matches:true}:media(q)
    })()""")
    scripts=[]
    page.route('**/app.js*',lambda r:scripts.append(r))
    try:
        page.goto(url,wait_until='domcontentloaded')
        page.locator('body[data-entry=desktop] #modes').wait_for()
        check(page.locator('#promo').is_hidden() and len(scripts)==1,'Touch-enabled PC lost desktop mode')
        check(page.locator('#play').is_disabled() and page.locator('#continue').is_disabled() and
              page.locator('#avatarChoice').is_hidden() and page.locator('#speciesChoice').is_hidden(),
              'Hybrid entered the match before initialisation')
        check(page.locator('#portraits').is_visible() and
              page.locator('#portraits').evaluate("""e=>{
                  const layer=e.children[+e.dataset.layer],id=Number(layer.dataset.species)
                  return Number.isInteger(id)&&id>=0&&id<12&&
                    getComputedStyle(layer).backgroundImage.includes('/covers/'+document.body.dataset.cover+'.webp')
              }"""),
              'Missing desktop portraits on touch-enabled computer')
        choose(page,'#language','zh-Hant')
        check(page.locator('#avatar option').all_text_contents()==['小動物','男','女'] and
              page.locator('#species option').count()==12 and page.locator('#species option').last.text_content()=='樹熊',
              'Untranslated desktop character choice')
        print('PASS  Desktop with touch and keyboard/mouse, locked launch and character labels',flush=True)
    finally:
        page.close()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--site',type=Path,default=root/'site')
    parser.add_argument('--browser',default='chrome',choices=['chrome','chromium','msedge','webkit'])
    parser.add_argument('--url')
    parser.add_argument('--screens',type=Path)
    parser.add_argument('--strict',action='store_true')
    parser.add_argument('--lang',nargs='+',choices=list(LANGUAGES),default=list(LANGUAGES))
    args=parser.parse_args()
    if args.screens:args.screens.mkdir(parents=True,exist_ok=True)
    target=nullcontext(args.url) if args.url else local_site(None,args.site.resolve())
    with target as url,sync_playwright() as driver:
        browser=driver.webkit.launch() if args.browser=='webkit' else driver.chromium.launch(
            channel=None if args.browser=='chromium' else args.browser,args=['--mute-audio','--disable-background-networking'])
        try:
            for device in DEVICES:exercise(browser,url,*device,args)
            hybrid(browser,url)
        finally:
            browser.close()

if __name__=='__main__':
    main()

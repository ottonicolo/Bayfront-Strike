from picker import choose
import argparse
from contextlib import nullcontext
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from player import check, local_site, root

sizes = [(320, 568), (360, 640), (375, 812), (430, 932), (568, 320), (667, 375),
         (740, 412), (844, 390), (1024, 768), (1280, 720), (1920, 1080)]
languages = {
    'en': ['Play', 'Loading', 'Play online', 'Solo Royale', 'Squad Royale', 'Solo Campaign', 'Squad Campaign'],
    'zh-Hans': ['开始', '载入中', '联机', '吃鸡单人', '吃鸡多人', '战役单人', '战役多人'],
    'zh-Hant': ['開始', '載入中', '連線', '吃雞單人', '吃雞多人', '戰役單人', '戰役多人']
}
levels = ['friendly','easy','normal','hard','expert']
level_names = {'en':['Friendly','Easy','Normal','Hard','Pro'],'zh-Hans':['友好','简单','普通','困难','专业'],
               'zh-Hant':['友好','簡單','普通','困難','專業']}
change = """lang=>{
    const el=document.getElementById('language'), now=performance.now()
    el.value=lang
    el.dispatchEvent(new Event('input',{bubbles:true}))
    const labels=['#action','#progress [data-t=loading]','#online span','#modes button']
      .flatMap(selector=>Array.from(document.querySelectorAll(selector),e=>e.textContent))
    const ms=performance.now()-now
    const english=getComputedStyle(document.getElementById('wordmark'))
    const chinese=getComputedStyle(document.querySelector('.titleArt:not(.proof) .hanTitle'))
    const ready=document.body.dataset.loaded==='true'
    const rows=[...document.querySelectorAll('.titleArt>span')].filter(n=>n.getClientRects().length)
    const masks=rows.length===(ready?1:2)*(lang==='en'?1:2)&&rows.every(n=>
      getComputedStyle(n.parentNode).clipPath==='none'&&(ready?getComputedStyle(n).clipPath==='none':
      getComputedStyle(n).clipPath.startsWith('inset(')))
    return {lang:document.documentElement.lang,title:document.title,labels,ms,masks,
      logo:english.backgroundImage.includes('/wordmark.svg')&&(lang==='en'?chinese.display==='none':
        chinese.backgroundImage.includes('/wordmark-zh.svg')&&parseFloat(chinese.backgroundPositionY)===(lang==='zh-Hant'?100:0))}
}"""
bounds = """()=>{
    const controls=Array.from(document.querySelectorAll('#front button,#front label,#front .solo,#front #details,#front .choice'))
      .filter(el=>el.getClientRects().length)
    const errors=[]
    const title=document.querySelector('#front h1').getBoundingClientRect()
    if(title.right>innerWidth||title.top<0)errors.push(['title',Math.round(title.right),Math.round(title.top)])
    for(const el of controls){
      const r=el.getBoundingClientRect()
      if(r.x< -1||r.y< -1||r.right>innerWidth+1||r.bottom>innerHeight+1||el.scrollWidth>el.clientWidth+2)
        errors.push([el.id||el.textContent.trim().slice(0,20),Math.round(r.right),Math.round(r.bottom),el.scrollWidth-el.clientWidth])
    }
    const boxes=Array.from(document.querySelectorAll('#modes span'),el=>el.getBoundingClientRect())
    for(let i=1;i<boxes.length;i++)if(boxes[i-1].right>=boxes[i].x)errors.push(['modes',i])
    const progress=document.getElementById('progress')
    if(progress.getClientRects().length){
        const label=progress.querySelector('[data-t=loading]'),r=progress.getBoundingClientRect()
        if(label.clientHeight>parseFloat(getComputedStyle(label).lineHeight)+1||r.right>innerWidth+1||r.bottom>innerHeight+1)
            errors.push(['progress',label.clientHeight,Math.round(r.right),Math.round(r.bottom)])
    }
    const choices=Array.from(document.querySelectorAll('#online,.characterChoices label:not([hidden])'))
    for(const [i,el] of choices.entries()){
        const r=el.getBoundingClientRect()
        if(r.bottom>boxes[0].top+1)errors.push([el.id,'modes'])
        if(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))errors.push([el.id,'covered'])
        for(const other of choices.slice(0,i)){
            const s=other.getBoundingClientRect()
            if(Math.min(r.right,s.right)-Math.max(r.left,s.left)>1&&Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>1)
                errors.push([el.id,other.id])
        }
    }
    return errors
}"""

PROBE = """()=>{
    const $=name=>document.getElementById(name)
    const state=window.lobbyAudit={labels:[],positions:[],covers:[],errors:[],loaded:false}
    const snapshots=()=>{
        const root=document.documentElement.style,body=document.body.dataset
        const pct=$('percent').textContent,bar=$('progress').querySelector('b').style.width||'0%'
        const css=root.getPropertyValue('--load-progress').trim()||'0%'
        const value=Number.parseInt(pct,10)
        const paint=parseFloat(root.getPropertyValue('--paint-progress'))||0
        const ready=body.loaded==='true'
        const problem=(...reason)=>{if(state.errors.length<5)state.errors.push(reason)}
        if(value+'%'!==pct||pct!==bar||pct!==css)problem('sync',pct,bar,css)
        if(paint+0.001<value||paint>value+1.001)problem('paint',paint,value)
        if(!ready&&(!$('play').disabled||!$('continue').disabled||!$('avatarChoice').hidden||!$('speciesChoice').hidden))
            problem('premature',value)
        if(ready&&(value!==100||$('play').disabled||$('continue').disabled||$('avatarChoice').hidden))
            problem('ready',value)
        if(ready)state.loaded=true
        if(state.labels.at(-1)!==value)state.labels.push(value)
        if(state.positions.at(-1)!==paint){
            const previous=state.positions.at(-1)??0
            if(paint<previous||paint>previous+1.001)problem('jump',paint,previous)
            state.positions.push(paint)
        }
        if(state.covers.at(-1)?.[0]!==body.cover)state.covers.push([body.cover,Math.round(performance.now())])
    }
    const observer=new MutationObserver(snapshots)
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-loaded','data-cover','disabled','style','hidden'],
        subtree:true,childList:true,characterData:true})
    snapshots()
    window.finishAudit=()=>{snapshots();observer.disconnect();return state}
}"""
LABELS = {'en':['Animal','Male','Female','God'],'zh-Hans':['小动物','男','女','神'],'zh-Hant':['小動物','男','女','神']}
SPECIES = ['panda','red-panda','dog','cat','fox','rabbit','wolf','ox','sheep','lion','tiger','koala']
NAMES = {
    'en':['Panda','Red panda','Dog','Cat','Fox','Rabbit','Wolf','Ox','Sheep','Lion','Tiger','Koala'],
    'zh-Hans':['大熊猫','小熊猫','狗','猫','狐狸','兔子','狼','牛','绵羊','狮子','老虎','考拉'],
    'zh-Hant':['大熊貓','小熊貓','狗','貓','狐狸','兔子','狼','牛','綿羊','獅子','老虎','樹熊']
}
AT_REST = """()=>{
    const portraits=document.getElementById('portraits')
    return +getComputedStyle(portraits.querySelector('b')).opacity===Number(portraits.dataset.layer)
}"""

def locked(page):
    check(page.locator('#play').is_disabled() and page.locator('#continue').is_disabled(), 'Loading controls unlocked')
    check(page.locator('#avatarChoice').is_hidden() and page.locator('#speciesChoice').is_hidden() and
          page.locator('#progress').is_visible(), 'Premature character choice')
    page.evaluate("()=>{document.getElementById('play').click();document.getElementById('continue').click()}")
    check(page.locator('body').get_attribute('data-state')=='menu' and page.locator('#welcome').is_hidden(), 'Loading opened a match')

def complete(page):
    page.locator('body[data-loaded=true] #play:enabled').wait_for(state='visible',timeout=210000)
    page.locator('#avatarChoice').wait_for()
    check(page.evaluate("""()=>{
        const mark=document.getElementById('wordmark')
        const coral='rgb(255, 105, 66)',red='rgb(160, 35, 55)'
        return document.documentElement.style.getPropertyValue('--load-progress')==='100%'&&
            document.getElementById('percent').textContent==='100%'&&
            document.querySelector('#progress b').style.width==='100%'&&
            document.querySelectorAll('#wordmark').length===1&&
            getComputedStyle(mark).color===coral&&
            [...mark.querySelectorAll('span')].every(x=>getComputedStyle(x).color===coral)&&
            [...mark.querySelectorAll('b')].every(x=>getComputedStyle(x).color===red)&&
            getComputedStyle(document.querySelector('.titleArt.proof')).display==='none'
    }"""),'Final progress or title colors')
    check(page.locator('#progress').is_hidden() and page.locator('#continue').is_enabled(),'Incomplete scene unlock')

def portrait(page,key,lang):
    face=int(page.locator('#avatar').get_attribute('data-face'))
    kind=['animal','male','female'].index(key)
    check(face in [range(8,20),range(4),range(4,8)][kind],str((key,face)))
    animal=key=='animal'
    cover=SPECIES[face-8] if animal else key
    page.wait_for_function("name=>document.body.dataset.cover===name",arg=cover)
    page.wait_for_function(AT_REST)
    state=page.evaluate("""()=>{
        const el=id=>document.getElementById(id),root=el('portraits')
        const layer=root.children[+root.dataset.layer],thumb=getComputedStyle(el('speciesArt'))
        return {kind:el('avatar').value,face:el('world').dataset.face,label:el('avatarName').textContent,
            species:el('species').value,name:el('speciesName').textContent,show:!el('speciesChoice').hidden,
            key:layer.dataset.species,url:getComputedStyle(layer).backgroundImage,image:thumb.backgroundImage,
            position:thumb.backgroundPosition.split(' ').map(parseFloat),store:el('store').dataset.label}
    }""")
    check(state['kind']==key and state['face']==str(face) and state['label']==LABELS[lang][kind] and
          state['show']==animal and state['store']==('wardrobe' if animal else 'store'),str(state))
    if animal:
        i=face-8
        check(state['species']==state['key']==str(i) and state['name']==NAMES[lang][i] and
              '/covers/'+cover+'.webp' in state['url'],str(state))
        check('animals.webp' in state['image'] and abs(state['position'][0]-i%4*100/3)<.01 and
              state['position'][1]==(i//4)*50,str(state))
    else:
        check(('royale.webp' if key=='male' else 'campaign.webp') in state['url'],str(state))
    return face

def language(page, lang, times):
    result = page.evaluate(change, lang)
    check(result['lang'] == lang and result['labels'] == languages[lang], str(result))
    check(result['title']=={'en':'PolyU Battleground','zh-Hans':'理大战场','zh-Hant':'理大戰場'}[lang], 'Title mismatch')
    check(result['logo'], 'Vector logo '+lang)
    check(result['masks'], 'Independent row masks '+lang)
    check(page.locator('#level option').all_text_contents()==level_names[lang],'Difficulty labels '+lang)
    check(page.locator('#avatar option').all_text_contents()==LABELS[lang], 'Character labels '+lang)
    check(page.locator('#species option').all_text_contents()==NAMES[lang], 'Animal labels '+lang)
    times.append(result['ms'])

def exercise(browser, url, screenshots):
    page = browser.new_page(service_workers='block')
    page.set_default_timeout(40000)
    scripts, fonts, delayed, errors, times, posters = [], [], [], [], [], []
    page.on('pageerror', lambda e: errors.append(str(e)[:250]))
    page.on('request',lambda request:posters.append(urlsplit(request.url).path.split('/')[-1])
            if request.resource_type=='image' else None)
    page.route('**/app.js*', lambda route: scripts.append(route))
    page.route('**/*.woff2', lambda route: fonts.append(route))
    page.route('**/materials/brick.webp', lambda route: delayed.append(route))
    page.goto(url + '?mode=squad&lang=zh-Hant', wait_until='commit')
    page.wait_for_function("!!document.getElementById('front')?.pendingLobby")
    check(page.locator('body').get_attribute('data-entry')=='desktop' and page.locator('#promo').is_hidden(), 'Desktop entry')
    check(page.locator('#wordmark').text_content()=='PolyU Battleground' and
          page.locator('#wordmark b').all_text_contents()==['P','U','B','g'],'Brand casing and highlights')
    check(page.locator('#client').get_attribute('type')=='module','Browser entry')
    check(page.evaluate("Array.from(document.querySelectorAll('link[rel=stylesheet]'),n=>new URL(n.href).pathname.split('/').pop())")==
          ['style.css','cartography.css','locker.css','party.css','divine.css'], 'Desktop styles')
    check(page.locator('[aria-pressed=true][data-mode]').get_attribute('data-mode') == 'squad', 'Deep link')
    page.wait_for_function('names=>names.includes(document.body.dataset.cover)',arg=SPECIES)
    page.evaluate(PROBE)
    locked(page)
    check(page.locator('#portraits').is_visible() and page.locator('#portraits').get_attribute('aria-hidden')=='true','Portrait layer')
    check(page.evaluate('''()=>{
        const style=selector=>getComputedStyle(document.querySelector(selector))
        const f=style('#portraits b'),duration=parseFloat(f.transitionDuration)
        const root=document.getElementById('portraits'),current=root.children[+root.dataset.layer]
        return getComputedStyle(current).backgroundImage.includes('/covers/'+document.body.dataset.cover+'.webp')&&
          f.transitionProperty.includes('opacity')&&duration>=.8&&duration<=1.3&&
          style('.titleArt.proof').filter.includes('grayscale(1)')&&
          [...document.querySelectorAll('.titleArt>span')].every(el=>getComputedStyle(el).clipPath.startsWith('inset('))
    }'''),'Missing cover layers or title masks')
    for lang in ('en', 'zh-Hans', 'zh-Hant', 'zh-Hans'):
        language(page, lang, times)
    check(page.locator('#level').evaluate('e=>e.value')=='normal','Normal difficulty by default')
    check(page.locator('select').count()==0,'Native browser select is present')
    page.locator('#level').focus()
    page.keyboard.press('Enter')
    page.keyboard.press('End')
    check(page.locator('#choicePopup .pointer').get_attribute('data-value')=='expert','Keyboard endpoint')
    page.keyboard.press('Escape')
    check(page.locator('#choicePopup').count()==0 and page.locator('#level').evaluate('e=>e.value')=='normal','Escape changed difficulty')
    check(page.locator('#level option').evaluate_all('a=>a.map(el=>el.value)')==levels,'Difficulty order')
    for key,label in zip(levels,level_names['zh-Hans']):
        choose(page,'#level',key)
        check(page.locator('#difficulty').text_content()==label,'Early difficulty '+key)
    check(fonts and len(scripts) == 1, 'Expected delayed fonts and app')
    page.locator('[data-mode=coop]').click()
    page.locator('#following').click()
    page.unroute('**/*.woff2')
    for item in fonts:
        item.continue_()
    print('PASS  Early language, mode and level selection while scripts and fonts are pending',flush=True)
    with page.expect_request('**/materials/brick.webp',timeout=90000):
        scripts.pop().continue_()
    page.wait_for_function("!document.getElementById('front').pendingLobby&&!document.getElementById('online').disabled")
    page.wait_for_function("window.lobbyAudit.labels.at(-1)>0")
    locked(page)
    page.wait_for_function("document.fonts.status==='loaded'",timeout=25000)
    page.wait_for_function('''()=>{
        const alpha=+getComputedStyle(document.querySelector('#portraits b')).opacity
        return alpha>.07&&alpha<.93
    }''',timeout=16000)
    if screenshots:page.screenshot(path=screenshots/'lobby-crossfade.png')
    page.wait_for_function(AT_REST)
    if screenshots:page.screenshot(path=screenshots/'lobby-loading-animal.png')
    locked(page)
    check(page.locator('html').get_attribute('lang') == 'zh-Hans' and
          page.locator('[aria-pressed=true][data-mode]').get_attribute('data-mode') == 'coop' and
          page.locator('#arena').text_content() == '创新楼' and page.locator('#level').evaluate('e=>e.value') == 'expert',
          'Initial choices changed during handoff')
    page.wait_for_function("document.fonts.status==='loaded'",timeout=25000)
    choose(page,'#language','en')
    choose(page,'#language','zh-Hant')
    check(page.locator('#arena').text_content() == '創新樓', 'In-game language selection')
    for key,label in zip(levels,level_names['zh-Hant']):
        choose(page,'#level',key)
        check(page.locator('#difficulty').text_content()==label,'Desktop difficulty '+key)
    choose(page,'#level','friendly')
    print('PASS  Before app.js, blocked fonts, five difficulty options and script handoff', flush=True)
    for width,height in sizes:
        page.set_viewport_size({'width':width,'height':height})
        for lang in languages:
            language(page, lang, times)
            page.wait_for_function("document.fonts.status==='loaded'",timeout=25000)
            for mode in ('coop','royale'):
                page.locator('[data-mode='+mode+']').evaluate('button=>button.click()')
                faults = page.evaluate(bounds)
                check(not faults, str((width, height, lang, mode, faults)))
            if screenshots and (width,height) in [(320,568),(568,320),(1280,720),(1920,1080)]:
                page.screenshot(path=screenshots / f'lobby-{width}-{lang}.png')
    page.wait_for_function('window.lobbyAudit.covers.length>=3',timeout=18000)
    check(len(delayed)==1 and not errors, 'Unexpected resources or errors '+str((len(delayed),errors)))
    locked(page)
    page.set_viewport_size({'width':1280,'height':720})
    print('PASS  Delayed brick, progress gate and loading viewport checks',flush=True)
    delayed.pop().continue_()
    complete(page)
    print('PASS  Scene ready',flush=True)
    result=page.evaluate('window.finishAudit()')
    check(result['loaded'] and not result['errors'],str(result['errors']))
    check(result['labels']==list(range(101)),str(result['labels']))
    check(len({c[0] for c in result['covers'][:3]})==3 and all(c[0] in SPECIES for c in result['covers']),
          str(result['covers']))
    check('royale.webp' not in posters and 'campaign.webp' not in posters,str(posters))
    interval=result['covers'][2][1]-result['covers'][1][1]
    check(3300<=interval<=8000,'Unexpected loading cover interval '+str(interval))
    check(page.locator('#avatar').get_attribute('role')=='combobox','Missing character picker')
    check(page.locator('#avatar option').evaluate_all('os=>os.map(o=>o.value)')==['animal','male','female','god'],'Character order')
    check(page.locator('#species option').evaluate_all('os=>os.map(o=>o.value)')==[str(i) for i in range(12)],'Animal order')
    portrait(page,'animal','zh-Hant')
    page.locator('#species').focus()
    page.keyboard.press('Enter')
    check(page.locator('#choicePopup [role=option] i.speciesArt[aria-hidden=true]').count()==12,'Species picker icons')
    if screenshots:page.screenshot(path=screenshots/'picker-species.png')
    page.keyboard.press('End')
    page.keyboard.press('Enter')
    check(portrait(page,'animal','zh-Hant')==19,'Keyboard did not select koala')
    for i in [0,*range(2,11),1]:
        choose(page,'#species',str(i))
        check(portrait(page,'animal','zh-Hant')==i+8,'Species '+str(i))
    if screenshots:page.screenshot(path=screenshots/'lobby-ready-animal.png')
    for width,height in sizes:
        page.set_viewport_size({'width':width,'height':height})
        for lang in languages:
            language(page,lang,times)
            check(portrait(page,'animal',lang)==9,'Language changed the selected character')
            for mode in ('campaign','squad'):
                page.locator('[data-mode='+mode+']').evaluate('el=>el.click()')
                faults=page.evaluate(bounds)
                check(not faults,str(('ready',width,height,lang,mode,faults)))
            if screenshots and (width,height) in [(320,568),(568,320),(1280,720)]:
                page.screenshot(path=screenshots/f'ready-{width}-{lang}.png')
    page.set_viewport_size({'width':1280,'height':720})
    choose(page,'#avatar','male')
    first=portrait(page,'male','zh-Hant')
    page.locator('#avatar').focus()
    page.keyboard.press('Enter')
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    check(portrait(page,'female','zh-Hant')==first+4,'Keyboard portrait did not preserve the face variant')
    if screenshots:page.screenshot(path=screenshots/'lobby-ready-female.png')
    print('PASS  All twelve characters, avatar previews and keyboard controls',flush=True)
    page.locator('#store').click(timeout=120000)
    page.locator('#sections [data-category=face]').click()
    check(page.locator('#merch [data-kind=face][aria-pressed=true]').get_attribute('data-choice')==str(first+4),'Store lost face')
    page.locator('#merch [data-kind=face][data-choice="7"]').click()
    page.locator('#unlock').click()
    page.locator('#exitStore').click()
    complete(page)
    check(portrait(page,'female','zh-Hant')==7,'Store selection lost on return')
    choose(page,'#avatar','male')
    check(portrait(page,'male','zh-Hant')==3,'Store face variant was reset')
    if screenshots:page.screenshot(path=screenshots/'lobby-ready-male.png')
    choose(page,'#avatar','animal')
    check(portrait(page,'animal','zh-Hant')==9,'Store reset the last chosen animal')
    check(not errors,str(errors))
    print('PASS ',len(sizes)*len(languages)*4,'layouts, 101 loading values, cover interval',interval,
          'ms, max synchronous translation',round(max(times),2),'ms, store and keyboard character mapping',flush=True)
    page.close()

def retry(browser,url,screenshots):
    page = browser.new_page(service_workers='block',reduced_motion='reduce')
    page.set_default_timeout(30000)
    page.route('**/app.js*',lambda route: route.abort(),times=1)
    page.goto(url+'?mode=clash&lang=zh-Hans',wait_until='domcontentloaded')
    page.locator('#play:enabled').wait_for()
    check(page.locator('#action').text_content()=='重试','Missing retry after game script error')
    check(page.locator('[aria-pressed=true][data-mode]').get_attribute('data-mode')=='campaign','Legacy link')
    choose(page,'#language','zh-Hant')
    page.locator('[data-mode=squad]').click()
    held=[]
    page.route('**/materials/brick.webp',lambda route:held.append(route))
    with page.expect_request('**/materials/brick.webp',timeout=90000):
        with page.expect_navigation(wait_until='domcontentloaded'):
            page.locator('#play').click()
    still=page.locator('body').get_attribute('data-cover')
    page.wait_for_timeout(4400)
    locked(page)
    check(still in SPECIES and page.locator('body').get_attribute('data-cover')==still and
          page.locator('#portraits b').evaluate('e=>getComputedStyle(e).opacity')=='0','Reduced motion auto-rotation')
    check(len(held)==1,'Missing game resource hold')
    print('PASS  Script retry and reduced motion with delayed asset',flush=True)
    held.pop().continue_()
    complete(page)
    check(page.locator('#action').text_content()=='開始' and
          page.locator('[aria-pressed=true][data-mode]').get_attribute('data-mode')=='squad','Retry lost choices')
    portrait(page,'animal','zh-Hant')
    choose(page,'#avatar','female')
    portrait(page,'female','zh-Hant')
    check(page.locator('#portraits b').evaluate("e=>parseFloat(getComputedStyle(e).transitionDuration)") == 0,
          'Reduced motion crossfade')
    if screenshots:
        page.screenshot(path=screenshots/'lobby-ready.png')
        page.locator('#language').click()
        page.screenshot(path=screenshots/'picker-language.png')
        page.keyboard.press('Escape')
        page.locator('#level').click()
        page.screenshot(path=screenshots/'picker-difficulty.png')
    print('PASS  Script retry, compatibility link, last language and full color logo',flush=True)
    page.close()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--site',default=root/'target'/'web',type=Path)
    parser.add_argument('--url')
    parser.add_argument('--browser',default='chrome',choices=['chrome','chromium','msedge','webkit'])
    parser.add_argument('--screenshots',type=Path)
    args=parser.parse_args()
    if args.screenshots:args.screenshots.mkdir(parents=True,exist_ok=True)
    target=nullcontext(args.url) if args.url else local_site(None,args.site)
    flags=['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']
    with target as url,sync_playwright() as driver:
        check(urlsplit(url).scheme in ['http','https'],'Expected HTTP URL')
        browser=driver.webkit.launch() if args.browser=='webkit' else driver.chromium.launch(
            channel=None if args.browser=='chromium' else args.browser,args=flags)
        try:
            exercise(browser,url,args.screenshots)
            retry(browser,url,args.screenshots)
        finally:
            browser.close()

if __name__=='__main__':
    main()

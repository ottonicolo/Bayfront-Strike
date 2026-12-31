import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
from pathlib import Path
import subprocess
import sys
from threading import Thread
import time

from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]

observation="""
import {trace as readRay,eye as readEye,chamber as readAmmo} from './ordnance.js'
Object.defineProperty(window,'readPlayer',{value:()=>{
  const a=game?.hero
  const base={state,lock:document.pointerLockElement?.id||'',drag:input.drag,free:input.free}
  if(!a)return base
  const sight=a.position.clone()
  sight.y+=readEye(a)
  const subjects=[]
  for(const b of game.actors){
    if(!b.alive||b.team===a.team)continue
    const d=b.position.clone()
    d.y+=readEye(b)
    const head=readRay(game.arena,game.actors,a,sight,d.clone().sub(sight).normalize()).target===b
    d.y-=.41
    const chest=readRay(game.arena,game.actors,a,sight,d.sub(sight).normalize()).target===b
    if(head||chest)subjects.push({id:b.id,head,hp:b.hp,at:b.position.toArray(),vx:b.moveX,vz:b.moveZ})
  }
  return {...base,clock:game.time,phase:game.phase,mode:game.options.mode,arena:game.arena.id,
    yaw:a.yaw,pitch:a.pitch,sway:a.sway,punch:a.punch,eye:sight.toArray(),grounded:a.grounded,
    gain:.00224*profile.options.sensitivity/(1+a.ads*(gear[a.weapon].zoom-1)),
    crouch:a.crouch,sprint:a.sprint,speed:a.speed,weapon:a.weapon,primary:a.primary,draw:a.draw,
    ammo:[...readAmmo(a)],ads:a.ads,reload:a.reload,shield:a.shield,credits:a.credits,
    shots:a.fired,hits:a.hits,kills:a.kills,damage:a.damage,subjects,eliminated:game.actors.filter(b=>b.team&&!b.alive).map(b=>b.id)}
}})
"""

practice_fixture="""
window.stationaryOpponents=(aim=false)=>{
  if(game.options.mode!=='campaign'||game.phase!=='prepare')throw Error('Expected campaign preparation')
  for(const bot of game.actors.slice(1))game.remotes.set(bot.id,{input:{},held:false})
  if(!aim)return
  const a=game.hero,b=game.actors[1],angle=a.yaw+.28
  const x=a.position.x-Math.sin(angle)*6,z=a.position.z-Math.cos(angle)*6
  if(!game.arena.clear(a.position.x,a.position.z,x,z,.42))throw Error('Blocked test position')
  b.position.set(x,game.arena.elevation(x,z),z)
  if(!readPlayer().subjects.some(s=>s.id===b.id&&s.head))throw Error('No visible practice target')
}
"""

def bundle(inspect=True,extra='',minify=True):
    source=(root/'src/app.js').read_text(encoding='utf-8')+(observation if inspect else '')+extra
    build="""const fs=require('node:fs')
      const stdin={contents:fs.readFileSync(0,'utf8'),resolveDir:process.cwd(),sourcefile:'app.js'}
      const result=require('esbuild').buildSync({stdin,write:false,format:'esm',bundle:true,
        minify:process.argv[1]==='minify',logLevel:'error'})
      process.stdout.write(result.outputFiles[0].contents)"""
    return subprocess.check_output(['node','-e',build,'minify' if minify else 'readable'],cwd=root/'src',input=source.encode())

@contextmanager
def local_site(source,folder=None):
    class Handler(SimpleHTTPRequestHandler):
        def log_message(self,*args):
            pass
        def do_GET(self):
            if source is None or self.path.split('?',1)[0]!='/app.js':
                return super().do_GET()
            self.send_response(200)
            self.send_header('Content-Type','text/javascript')
            self.send_header('Content-Length',str(len(source)))
            self.end_headers()
            self.wfile.write(source)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(folder or root/'site')))
    thread=Thread(target=server.serve_forever,daemon=True)
    thread.start()
    try:
        yield 'http://127.0.0.1:'+str(server.server_port)+'/'
    finally:
        server.shutdown()
        thread.join()
        server.server_close()

def check(value,reason):
    if not value:raise AssertionError(reason)

def arc(angle):
    return math.atan2(math.sin(angle),math.cos(angle))

class Player:
    def __init__(self,page,args):
        self.page=page
        self.args=args
        self.key=page.keyboard
        self.mouse=page.mouse
        self.x=0
        self.y=0
        self.errors=[]
        self.page.set_default_timeout(45000 if args.swiftshader else 16000)
        self.page.on('pageerror',lambda e:self.errors.append(str(e)[:440]))
        self.page.on('console',lambda e:self.errors.append(e.text[:440]) if e.type=='error' else None)
        self.page.on('response',lambda r:self.errors.append([r.status,r.url]) if r.status>=400 else None)

    def read(self):
        return self.page.evaluate('readPlayer()')

    def wait(self,condition,timeout=3400):
        self.page.wait_for_function('()=>{const a=readPlayer();return '+condition+'}',timeout=max(timeout,45000 if self.args.swiftshader else 6000))

    def snap(self,name):
        if self.args.photos:
            self.page.screenshot(path=self.args.output/(name+'.png'))

    def click(self,selector):
        element=self.page.locator(selector)
        element.wait_for()
        element.scroll_into_view_if_needed()
        rect=element.bounding_box()
        self.x=round(rect['x']+rect['width']/2)
        self.y=round(rect['y']+rect['height']/2)
        self.mouse.click(self.x,self.y)

    def move(self,x,y,steps=1):
        self.x+=round(x)
        self.y+=round(y)
        self.mouse.move(self.x,self.y,steps=steps)

    def locked(self):
        self.wait("a.state==='playing'&&a.lock==='world'&&!a.drag&&!a.free",1300)

    def start(self,arena,mode='campaign',fallback=False):
        self.click('#modes [data-mode="'+mode+'"]')
        self.click('#play')
        self.wait("a.state==='welcome'||a.state==='playing'")
        if self.read()['state']=='welcome':self.click('#veteran')
        self.wait("a.state==='playing'",90000)
        if fallback:self.wait("a.drag&&!a.lock")
        else:self.locked()
        self.wait("a.clock>0&&a.phase!==undefined")
        s=self.read()
        check(s['arena']==arena and s['mode']==mode,'Selected arena and mode')
        check(s['shots']==0 and not s['ads'],'The play click fired or aimed')
        return s

    def live(self,aim=False):
        self.page.evaluate('aim=>stationaryOpponents(aim)',aim)
        self.key.press('Space')
        self.wait("a.phase==='live'&&a.grounded")

    def pause(self):
        self.key.press('Escape')
        self.wait("a.state==='paused'&&!a.lock")
        s=self.read()
        self.move(17,-11)
        self.page.wait_for_timeout(80)
        frozen=self.read()
        check(all(frozen[k]==s[k] for k in ['clock','yaw','pitch','shots']),'Simulation or aim changed while paused')

    def leave(self):
        self.pause()
        self.click('#leave')
        self.wait("a.state==='menu'&&!a.lock")

    def reticle(self):
        self.page.locator('#reticle b').wait_for()
        center=self.page.locator('#reticle b').evaluate('''b=>{
          const r=b.getBoundingClientRect()
          return [r.left+r.width/2-innerWidth/2,r.top+r.height/2-innerHeight/2]
        }''')
        check(max(map(abs,center))<=.75,'Reticle offset '+str(center))
        return center

    def follow(self,s,selected=None):
        x,y,z=s['eye']
        candidates=[]
        for b in s['subjects']:
            if selected is not None and selected!=b['id']:continue
            bx,by,bz=b['at']
            dx=bx-x+b['vx']*.023
            dz=bz-z+b['vz']*.023
            yaw=arc(s['yaw']+s['sway']-math.atan2(-dx,-dz))
            pitch=s['pitch']+s['punch']-math.atan2(by+(1.59 if b['head'] else 1.2)-y,math.hypot(dx,dz))
            if abs(yaw)<.84:candidates.append((abs(yaw),b['id'],yaw,pitch))
        if not candidates:return None
        _,chosen,yaw,pitch=min(candidates)
        self.move(yaw/s['gain'],pitch/s['gain'])
        return chosen

    def first_elimination(self,arena):
        center=self.reticle()
        self.snap(arena+'-ready')
        self.mouse.down(button='right')
        try:
            self.wait("a.ads>.98&&document.getElementById('reticle').hidden")
            s=self.read()
            target=self.follow(s)
            check(target is not None,'No clear first target')
            self.snap(arena+'-aim')
            self.follow(self.read(),target)
            self.mouse.down()
            try:
                end=time.monotonic()+(35 if self.args.swiftshader else 3.5)
                while time.monotonic()<end:
                    s=self.read()
                    if s['kills'] or s['reload']:break
                    if self.follow(s,target) is None:
                        self.page.wait_for_timeout(20)
                    else:self.page.wait_for_timeout(11)
            finally:
                self.mouse.up()
        finally:
            self.mouse.up(button='right')
        self.wait("a.kills>=1&&a.hits>=1",900)
        killed=self.read()
        check(killed['damage']>=100,'Target damage')
        check(target in killed['eliminated'],'First target survived')
        check(self.page.locator('#confirm').is_visible(),'Elimination confirmation')
        self.snap(arena+'-kill')
        self.key.press('r')
        self.wait("a.reload>0&&document.getElementById('reticle').hidden")
        self.mouse.down()
        self.page.wait_for_timeout(120)
        self.mouse.up()
        check(self.read()['shots']==killed['shots'],'Reload permitted a shot')
        self.wait("!a.reload&&a.ammo[0]===24",5000)
        check(self.read()['ammo'][1]==72-killed['shots'],'Unexpected reserve after reload')
        self.reticle()
        return dict(id=target,shots=killed['shots'],hits=killed['hits'],clock=killed['clock'],center=center)

    def motion(self):
        before=self.read()
        self.key.press('Space')
        self.wait("!a.grounded&&a.eye[1]>"+str(before['eye'][1]+.25))
        peak=self.read()['eye'][1]
        self.wait("a.grounded")
        self.key.down('Control')
        self.wait("a.crouch>.91")
        crouched=self.read()
        self.key.up('Control')
        self.wait("a.crouch<.08")
        check(before['eye'][1]-crouched['eye'][1]>.5,'Crouching did not lower the view')
        self.key.down('w')
        self.key.down('Shift')
        self.wait("a.sprint&&a.speed>6.5")
        self.wait("Math.hypot(a.eye[0]-("+str(before['eye'][0])+"),a.eye[2]-("+str(before['eye'][2])+"))>1.1")
        self.key.up('Shift')
        self.key.up('w')
        self.wait("a.speed<.07")
        stopped=self.read()
        moved=math.dist(before['eye'],stopped['eye'])
        check(moved>1,'Standing still during sprint')
        self.move(3400,0,steps=23)
        spin=self.read()
        delta=stopped['yaw']-spin['yaw']
        check(delta>2*math.pi,'Horizontal view stopped before a full turn')
        self.move(78,0,steps=3)
        check(self.read()['yaw']<spin['yaw']-.13,'View stuck after turning')
        self.move(-3478,0,steps=24)
        check(abs(self.read()['yaw']-stopped['yaw'])<.025,'View failed to return')
        self.move(0,1700,steps=8)
        check(self.read()['pitch']<-1.4,'Downward pitch')
        self.move(0,-105,steps=3)
        check(self.read()['pitch']>-1.3,'Pitch stuck at lower limit')
        self.move(0,self.read()['pitch']/stopped['gain'])
        return dict(jump=round(peak,3),crouch=round(crouched['eye'][1],3),meters=round(moved,2),turn=round(math.degrees(delta),1))

    def gear(self):
        self.leave()
        self.start('canopy')
        self.key.press('b')
        self.wait("a.state==='shop'&&!a.lock")
        self.click('[data-item="smg"]')
        self.click('#equip')
        self.locked()
        self.wait("a.weapon==='smg'&&a.draw===1")
        self.live()
        self.mouse.down()
        try:
            self.wait("a.ammo[0]<=30")
            self.key.press('2')
            self.wait("a.weapon==='pistol'&&a.draw===1")
            self.wait('a.clock>='+str(self.read()['clock']+.33))
            side=self.read()
            check(side['ammo'][0]>=11,'Held trigger fired the sidearm repeatedly')
            self.key.press('1')
            self.wait("a.weapon==='smg'&&a.draw===1&&a.shots>"+str(side['shots']))
        finally:
            self.mouse.up()
        self.key.press('q')
        self.wait("a.weapon==='pistol'&&a.draw===1")
        ready=self.read()
        self.mouse.down()
        try:
            self.wait('a.shots>'+str(ready['shots']))
            self.wait('a.clock>='+str(self.read()['clock']+.47))
            fired=self.read()
        finally:
            self.mouse.up()
        check(fired['weapon']=='pistol' and fired['ammo'][0]==ready['ammo'][0]-1 and fired['shots']==ready['shots']+1,
              f"Expected one sidearm shot, magazine {ready['ammo'][0]} to {fired['ammo'][0]}, shots {ready['shots']} to {fired['shots']}")
        self.key.press('b')
        self.locked()
        check(self.read()['weapon']=='pistol','Live shopping changed loadout')
        self.leave()
        self.start('canopy')
        self.key.press('b')
        self.wait("a.state==='shop'&&!a.lock")
        self.click('[data-item="rifle"]')
        self.key.press('b')
        self.locked()
        self.wait("a.weapon==='rifle'&&a.draw===1")
        self.live()
        self.key.down('Tab')
        self.page.locator('#board .lineup').wait_for()
        self.key.up('Tab')
        check(not self.page.locator('#board').is_visible(),'Scoreboard persisted')
        return dict(heldSidearmShots=12-side['ammo'][0],rifleAmmo=self.read()['ammo'])

    def handoff(self):
        start=self.read()
        self.mouse.down()
        self.wait("a.shots>"+str(start['shots']))
        self.pause()
        self.mouse.up()
        stopped=self.read()
        self.click('#resume')
        self.locked()
        self.page.wait_for_timeout(310)
        check(self.read()['shots']==stopped['shots'],'Trigger remained held across pause')
        self.key.down('m')
        self.key.down('m')
        self.wait("a.state==='tactical'&&!a.lock")
        self.key.up('m')
        self.key.press('Escape')
        self.locked()
        self.key.press('h')
        self.wait("a.state==='options'&&!a.lock")
        self.key.press('Escape')
        self.wait("a.state==='paused'&&!a.lock")
        self.click('#resume')
        self.locked()
        self.key.down('Alt')
        self.wait("a.free&&!a.lock")
        frozen=self.read()
        self.move(-81,-50)
        self.page.wait_for_timeout(100)
        after=self.read()
        check(frozen['clock']==after['clock'] and frozen['yaw']==after['yaw'],'Temporary cursor release changed play')
        self.key.up('Alt')
        self.locked()
        for key in ['m','Alt']:
            for delay in [0,2,7,16,40,110]:
                if key=='m':self.key.press('m')
                else:self.key.down('Alt')
                if delay:self.page.wait_for_timeout(delay)
                if key=='m':self.key.press('m')
                else:self.key.up('Alt')
                self.page.wait_for_timeout(55)
                self.locked()
        before=self.read()
        self.move(-31,0)
        check(self.read()['yaw']>before['yaw']+.05,'Pointer did not turn after fast toggles')
        for i in range(5):
            self.key.press('m')
            self.key.press('m')
        self.key.press('Escape')
        self.wait("a.state==='paused'&&!a.lock")
        self.page.wait_for_timeout(390)
        check(self.read()['state']=='paused' and not self.read()['lock'],'Deferred lock interrupted pause')
        self.click('#resume')
        self.locked()
        return dict(map=12,temporary=7)

    def purchase(self):
        self.start('highrise')
        self.key.press('b')
        self.wait("a.state==='shop'&&!a.lock")
        choices=[]
        for item,credit,shield in [('marksman',100,45),('shield',650,0),('smg',1800,0),('shield',1250,45)]:
            self.click('[data-item="'+item+'"]')
            a=self.read()
            check((a['credits'],a['shield'])==(credit,shield),'Purchase '+item)
            check(str(credit) in self.page.locator('#balance').inner_text(),'Missing balance')
            choices.append((item,credit,shield))
        self.snap('purchase')
        self.click('#equip')
        self.locked()
        self.wait("a.phase==='prepare'&&a.weapon==='smg'&&a.draw===1")
        self.key.press('Space')
        self.wait("a.phase==='live'&&a.grounded")
        self.key.press('b')
        self.page.wait_for_timeout(120)
        self.locked()
        check(self.read()['credits']==1250,'Purchase changed after preparation')
        self.reticle()
        self.leave()
        return choices

    def drag(self):
        self.start('canopy',fallback=True)
        before=self.read()
        self.move(81,0)
        hover=self.read()
        check(hover['yaw']<before['yaw']-.10 and hover['shots']==0,'Mouse look on capture denial')
        self.mouse.down(button='right')
        self.move(165,-22,steps=8)
        self.mouse.up(button='right')
        after=self.read()
        check(after['yaw']<hover['yaw']-.20 and after['shots']==0,'Right button look fallback')
        self.move(68,0)
        moved=self.read()
        check(moved['yaw']<after['yaw']-.08 and moved['shots']==0,'Free aim after releasing right button')
        self.pause()
        self.click('#resume')
        self.wait("a.state==='playing'&&a.drag&&!a.lock")
        self.leave()
        return True

def run(options):
    options.output.mkdir(parents=True,exist_ok=True)
    flags=['--mute-audio','--disable-background-networking']
    if options.swiftshader:flags.extend(['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    elif sys.platform=='darwin':flags.append('--use-angle=metal')
    report={'arenas':{},'errors':[]}
    with local_site(bundle(extra=practice_fixture)) as url, sync_playwright() as driver:
        browser=driver.chromium.launch(channel='chrome',headless=True,args=flags)
        report['chrome']=browser.version
        try:
            for fallback in [False,True]:
                page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=.4 if options.swiftshader else 1,service_workers='block')
                if fallback:
                    page.add_init_script("Object.defineProperty(Element.prototype,'requestPointerLock',{value:undefined})")
                user=Player(page,options)
                page.goto(url+'?mode=campaign',wait_until='domcontentloaded',timeout=90000)
                page.locator('body[data-loaded=true]').wait_for(state='attached',timeout=180000)
                if fallback:
                    report['drag']=user.drag()
                else:
                    for index,arena in enumerate(['canopy','switchyard','highrise']):
                        if index:user.click('#following')
                        user.start(arena)
                        user.live(aim=True)
                        data=report['arenas'][arena]={}
                        data['kill']=user.first_elimination(arena)
                        data['motion']=user.motion()
                        if index==0:
                            data['kit']=user.gear()
                            data['toggles']=user.handoff()
                        print(arena,data,flush=True)
                        user.leave()
                    report['purchase']=user.purchase()
                report['errors'].extend(user.errors)
                check(not user.errors,user.errors)
                page.close()
        except BaseException:
            if not page.is_closed():
                page.screenshot(path=options.output/'failure.png')
                report['failure']=page.evaluate("typeof readPlayer==='function'?readPlayer():{state:document.body.dataset.state}")
                report['errors']=user.errors
                print(report['failure'],flush=True)
            raise
        finally:
            browser.close()
            (options.output/'player.json').write_text(json.dumps(report,indent=2))
    print('Passed',report['chrome'],flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,default=root/'test-output'/'player')
    parser.add_argument('--photos',action='store_true')
    parser.add_argument('--swiftshader',action='store_true')
    run(parser.parse_args())

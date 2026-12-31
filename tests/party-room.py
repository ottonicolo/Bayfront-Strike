from picker import choose
import argparse
from contextlib import nullcontext
from pathlib import Path
import re
import runpy
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from player import check,local_site,root
from portable import choose_veteran,INTRO

Broker=runpy.run_path(str(Path(__file__).with_name('party-link.py')))['Broker']
probe="""
window.roomTraffic={signals:0,channels:0,frames:0,bytes:0,received:0,peakFrames:0,peakBytes:0}
window.RTCPeerConnection=class extends window.RTCPeerConnection {
    constructor(settings,...args){
        super({...settings,iceServers:[]},...args)
        roomTraffic.signals++
        this.addEventListener('datachannel',e=>observe(e.channel))
    }
    createDataChannel(...args){
        const channel=super.createDataChannel(...args)
        observe(channel)
        return channel
    }
}
function observe(channel){
    if(channel.label!=='polyu-battleground-v1')return
    const n=++roomTraffic.channels
    channel.addEventListener('close',()=>{if(n===roomTraffic.channels)roomTraffic.open=false})
    channel.addEventListener('open',()=>{if(n===roomTraffic.channels)roomTraffic.open=true})
    roomTraffic.open=channel.readyState==='open'
    roomTraffic.frames=roomTraffic.bytes=roomTraffic.received=0
    window.interruptRoom=()=>channel.close()
    const raw=channel.send
    const frame=msg=>msg instanceof ArrayBuffer||ArrayBuffer.isView(msg)||typeof msg==='string'&&msg.startsWith('["frame",')
    channel.send=function(data){
        if(n===roomTraffic.channels&&frame(data)){
            roomTraffic.frames++
            roomTraffic.bytes+=data.byteLength||data.length
        }
        return raw.call(this,data)
    }
    let windowAt=performance.now(),count=0,bytes=0
    channel.addEventListener('message',e=>{
        if(n!==roomTraffic.channels||!frame(e.data))return
        const now=performance.now()
        if(now-windowAt>=1000){windowAt=now;count=bytes=0}
        bytes+=e.data.byteLength||e.data.length
        roomTraffic.peakFrames=Math.max(roomTraffic.peakFrames,++count)
        roomTraffic.peakBytes=Math.max(roomTraffic.peakBytes,bytes)
        roomTraffic.received++
    })
}
Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copiedInvite=text}}})
"""

def button(page,selector):
    page.locator(selector).click(timeout=150000)

def check_layout(page):
    bad=page.evaluate("""()=>{
        const room=document.getElementById('room')
        const rect=room.getBoundingClientRect()
        const fields=[...room.querySelectorAll('input,game-choice,button')].filter(el=>el.getClientRects().length)
        const missed=fields.filter(el=>{
            const b=el.getBoundingClientRect()
            return b.right>innerWidth+1||b.left< -1||b.width<17||b.height<17
        }).map(el=>el.id||el.textContent)
        if(rect.left< -1||rect.right>innerWidth+1||room.scrollWidth-room.clientWidth>3)missed.push('dialog')
        return missed
    }""")
    check(not bad,'Clipped lobby controls '+str(bad))

def client(browser,url,broker,errors,viewport):
    context=browser.new_context(viewport=viewport,device_scale_factor=1,service_workers='block')
    context.route_web_socket('**',broker.connect)
    context.add_init_script(probe)
    page=context.new_page()
    page.set_default_timeout(150000)
    page.on('pageerror',lambda e:errors.append(str(e)[:260]))
    page.on('response',lambda r: errors.append([urlsplit(r.url).path,r.status]) if r.status>=400 else None)
    page.goto(url,wait_until='domcontentloaded')
    page.wait_for_function("()=>!document.getElementById('online').disabled",polling=40)
    page.evaluate('document.fonts.ready')
    return page

def check_wait(page,condition,timeout=45000):
    try:
        page.wait_for_function('()=>{const b=document.body.dataset;return ('+condition+')||b.state==="error"}',timeout=timeout,polling=60)
        check(page.evaluate('()=>{const b=document.body.dataset;return '+condition+'}'),condition)
    except Exception as ex:
        summary=page.evaluate("""()=>{
            const {state,self,gameMode,partySize,loaded}=document.body.dataset
            return {state,self,gameMode,partySize,loaded,controls:[...document.querySelectorAll('#room button')].filter(e=>e.getClientRects().length).map(e=>(e.id||e.textContent)+(e.disabled?'!':'')),traffic:roomTraffic}
        }""")
        raise AssertionError((condition,summary)) from ex

def snap(page,out,name):
    if not out:return
    out.mkdir(parents=True,exist_ok=True)
    page.screenshot(path=out/(name+'.png'),timeout=90000)

def until_running(page,index,mode):
    check_wait(page,f"b.state==='playing'&&b.self==='{index}'&&b.partySize==='2'&&b.gameMode==='{mode}'&&document.getElementById('world').dataset.view",150000)
    check_wait(page,"roomTraffic.open&&roomTraffic.frames>1&&roomTraffic.received>1",60000)

def fresh_traffic(page):
    start=page.evaluate('roomTraffic')
    check_wait(page,f"roomTraffic.open&&roomTraffic.channels==={start['channels']}&&roomTraffic.frames>{start['frames']}&&roomTraffic.received>{start['received']}",60000)
    return page.evaluate('roomTraffic')

def seat(page,selector):
    el=page.locator(selector)
    el.wait_for(state='visible',timeout=45000)
    return el

def enabled(page,selector,value=True):
    page.wait_for_function("([sel,on])=>{const b=document.querySelector(sel);return !!b&&b.getClientRects().length>0&&b.disabled!==on}",arg=[selector,value],polling=60,timeout=150000)

def reconnect(host,guest,broker,args):
    pages=[host,guest]
    previous=[page.evaluate('roomTraffic.channels') for page in pages]
    offers=broker.offers
    guest.evaluate('interruptRoom()')
    for page,n in zip(pages,previous):
        check_wait(page,'roomTraffic.channels>'+str(n))
    check(broker.offers>offers,'No new WebRTC offer after channel closure')
    if args.lobby:
        seat(guest,'#partyReady[aria-pressed=false]')
        enabled(guest,'#partyReady')
        enabled(host,'#partyStart',False)
        check(host.locator('[data-kick]').count()==1,'Guest seat not restored')
        check(not host.locator('[data-approve]').count(),'Admitted player needs duplicate approval')
        button(guest,'#partyReady')
        seat(guest,'#partyReady[aria-pressed=true]')
        enabled(host,'#partyStart')
    else:
        for index,page in enumerate(pages):until_running(page,index,args.mode)
    print('PASS restored WebRTC channel · retained seats ·', 'fresh readiness' if args.lobby else 'bidirectional gameplay',flush=True)

def run(browser,url,args):
    errors=[]
    broker=Broker()
    host=client(browser,url+'?lang=zh-Hans&quality=performance',broker,errors,{'width':1280,'height':720})
    guest=None
    try:
        check(not broker.peers,'Unexpected connection before opening multiplayer')
        check(host.evaluate("document.querySelector('#modes button').dataset.mode==='royale'"),'First option')
        check(host.evaluate("document.body.dataset.menuMode==='royale'"),'Default mode')
        check(host.locator('#online').inner_text().strip()=='联机','Chinese multiplayer button')
        button(host,'#online')
        check(host.evaluate('key=>localStorage.getItem(key)===null',INTRO),'First-visit marker written too early')
        choose_veteran(host,expected=True)
        seat(host,'#partyCreate')
        check_layout(host)
        check(not broker.peers,'Viewing the room setup must not contact a peer')
        host.locator('#partyName').fill('小海')
        choose(host,'#partyMode',args.mode)
        if args.mode=='coop':choose(host,'#partyArea','switchyard')
        choose(host,'#partyLevel','easy')
        snap(host,args.photos,'create-'+args.mode)
        button(host,'#partyCreate')
        code=seat(host,'#partyRoomCode').inner_text().strip()
        check(re.fullmatch('[A-HJ-NP-Z2-9]{8}',code),'Unexpected room code')
        check(len(broker.peers)==1,'Expected exactly one host connection')
        check_layout(host)
        button(host,'#partyCopy')
        check_wait(host,'!!window.copiedInvite')
        invite=host.evaluate('copiedInvite')
        check(invite.endswith('#room='+code),'Copied invite differs from room code')
        check('?' not in invite and '小海' not in invite,'Invite includes player information')
        guest=client(browser,url+'?lang=zh-Hant&quality=performance#room='+code,broker,errors,{'width':1024,'height':640})
        check(len(broker.peers)==1 and not broker.offers,'Opening an invite initiated a connection')
        choose_veteran(guest,expected=True)
        seat(guest,'#partyApply')
        check(guest.locator('#partyCode').input_value()==code,'Invite not prefilled')
        check(len(broker.peers)==1 and not broker.offers,'Guest contacted host without consent')
        check_layout(guest)
        guest.locator('#partyName').fill('小雲')
        snap(guest,args.photos,'join-'+args.mode)
        button(guest,'#partyApply')
        seat(host,'[data-approve]')
        check(host.locator('[data-reject]').count()==1,'Missing rejection option')
        check('小雲' in host.locator('#room').inner_text(),'Request omitted guest name')
        check('小海' not in guest.locator('#room').inner_text(),'Roster was visible before admission')
        check(not guest.locator('#partyReady').is_visible(),'Ready visible before admission')
        snap(host,args.photos,'request-'+args.mode)
        button(host,'[data-approve]')
        seat(guest,'#partyReady')
        seat(host,'[data-kick]')
        enabled(host,'#partyStart',False)
        check('小海' in guest.locator('#room').inner_text(),'Host name absent after explicit approval')
        check_layout(host)
        check_layout(guest)
        enabled(guest,'#partyReady')
        check(guest.evaluate("document.body.dataset.loaded==='true'"),'Guest enabled readiness before loading')
        button(guest,'#partyReady')
        seat(guest,'#partyReady[aria-pressed=true]')
        enabled(host,'#partyStart')
        button(guest,'#partyReady')
        seat(guest,'#partyReady[aria-pressed=false]')
        enabled(host,'#partyStart',False)
        button(guest,'#partyReady')
        seat(guest,'#partyReady[aria-pressed=true]')
        enabled(host,'#partyStart')
        snap(host,args.photos,'ready-'+args.mode)
        print('PASS desktop room · invite · two-party consent · readiness · simplified and traditional Chinese',flush=True)
        if args.lobby:
            if args.reconnect:reconnect(host,guest,broker,args)
            check(host.locator('.partySeat.empty').count()==2,'Room did not display two bots')
            button(host,'[data-kick]')
            button(host,'#partyStay')
            enabled(host,'#partyStart')
            button(host,'[data-kick]')
            button(host,'#partyConfirm')
            seat(guest,'#partyEdit')
            check(host.locator('.partySeat.empty').count()==3,'Kicked seat not released')
            button(guest,'#partyEdit')
            check(guest.locator('#partyName').input_value()=='小雲','Name lost during retry')
            check(guest.locator('#partyCode').input_value()==code,'Room lost during retry')
            button(guest,'#partyApply')
            seat(host,'[data-reject]').click()
            button(guest,'#partyEdit')
            guest.locator('#partyCode').fill(invite)
            button(guest,'#partyApply')
            seat(host,'[data-approve]')
            button(guest,'#partyCancel')
            host.locator('[data-approve]').wait_for(state='hidden',timeout=20000)
            button(guest,'#partyApply')
            seat(host,'[data-approve]').click()
            seat(guest,'#partyReady')
            button(guest,'#partyLeave')
            button(guest,'#partyStay')
            seat(guest,'#partyReady')
            button(guest,'#partyLeave')
            button(guest,'#partyConfirm')
            enabled(host,'#partyStart')
            check_wait(guest,"b.state==='menu'")
            check(host.locator('.partySeat.empty').count()==3,'Guest exit did not release the slot')
            button(host,'#partyLeave')
            button(host,'#partyConfirm')
            check_wait(host,"b.state==='menu'")
            button(host,'#online')
            choose_veteran(host,expected=False)
            seat(host,'#partyCreate')
            button(host,'#partyClose')
            check_wait(host,"b.state==='menu'")
            print('PASS kick cancellation · removal · decline · request cancellation · retry · leave · disband')
        else:
            check(host.evaluate("document.body.dataset.loaded==='true'"),'Host enabled match start before loading')
            button(host,'#partyStart')
            until_running(host,0,args.mode)
            until_running(guest,1,args.mode)
            if args.reconnect:reconnect(host,guest,broker,args)
            snap(host,args.photos,'playing-host-'+args.mode)
            snap(guest,args.photos,'playing-guest-'+args.mode)
            for index,page in enumerate([host,guest]):
                until_running(page,index,args.mode)
                traffic=fresh_traffic(page)
                check(traffic['open'] and traffic['received']>1 and traffic['frames']>1,traffic)
                check(page.evaluate("document.body.dataset.state==='playing'&&document.body.dataset.partySize==='2'"),'Room gone during rendering')
                print('PASS',args.mode,'player',index,traffic,flush=True)
        for page in [host,guest]:
            check(page.evaluate("key=>localStorage.length===1&&localStorage.getItem(key)==='done'&&!sessionStorage.length",INTRO),'Web storage exceeds the introductory preference')
        check(not errors,errors)
    except Exception:
        for name,page in [('failed-host',host),('failed-guest',guest)]:
            if page and not page.is_closed():
                print(name,page.evaluate("""()=>{
                    const {state,loaded,gameMode,self,partySize}=document.body.dataset
                    return {state,loaded,gameMode,self,partySize,room:document.getElementById('room')?.dataset.view,traffic:roomTraffic}
                }"""),errors,flush=True)
                snap(page,args.photos,name)
        raise
    finally:
        if guest:guest.context.close()
        host.context.close()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--mode',choices=['coop','squad'],default='squad')
    parser.add_argument('--lobby',action='store_true')
    parser.add_argument('--reconnect',action='store_true')
    parser.add_argument('--photos',type=Path)
    parser.add_argument('--url')
    parser.add_argument('--directory',type=Path,default=root/'site')
    parser.add_argument('--browser',choices=['chrome','chromium','msedge'],default='chrome')
    args=parser.parse_args()
    address=nullcontext(args.url) if args.url else local_site(None,args.directory)
    with sync_playwright() as p,address as url:
        browser=p.chromium.launch(channel=None if args.browser=='chromium' else args.browser,headless=True,args=['--disable-background-networking','--mute-audio','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-renderer-backgrounding','--disable-background-timer-throttling'])
        try:run(browser,url,args)
        finally:browser.close()

if __name__=='__main__':main()

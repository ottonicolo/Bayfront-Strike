import argparse
import json
from pathlib import Path
import subprocess
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
base='http://127.0.0.1:9785/'
build="""
import {build} from 'esbuild'
const source=await new Response(process.stdin).text()
const result=await build({bundle:true,minify:true,legalComments:'none',write:false,format:'iife',stdin:{contents:source,resolveDir:process.cwd()}})
process.stdout.write(result.outputFiles[0].contents)
"""

source="""
import {createParty,inviteURL,roomCode} from './src/party-link.js'
import {starter} from './src/wardrobe.js'
const log=window.log={states:[],data:[],starts:[],ends:[],leaves:[]}
const factory=async id=>{
  const {Peer}=await import('peerjs')
  return window.signal=new Peer(id,{host:'127.0.0.1',port:9785,secure:false,config:{iceServers:[]}})
}
window.party=createParty({
  peerFactory:__PUBLIC__?undefined:factory,
  onStart:(payload,state)=>log.starts.push([payload.seed,state.self]),
  onChange:s=>log.states.push(s.phase),
  onEnd:state=>log.ends.push(state.phase),
  onLeave:(reason,id)=>log.leaves.push([reason,id]),
  onData:(msg,id)=>log.data.push(msg instanceof Uint8Array?[id,msg.byteLength,msg[0],msg.at(-1)]:[id,msg])
})
window.host=()=>party.host({name:'Raven',look:starter},{arena:'switchyard',mode:'coop',level:'easy'})
window.apply=()=>party.join(roomCode(location.hash),{name:'Kite',look:{...starter,head:7,dye:15,fx:5}})
window.invite=()=>inviteURL(party.state.room)
"""

class Broker:
    def __init__(self):
        self.peers={}
        self.offers=0
    def connect(self,socket):
        peer=parse_qs(urlsplit(socket.url).query)['id'][0]
        if peer in self.peers:
            socket.send(json.dumps({'type':'ID-TAKEN'}))
            return
        self.peers[peer]=socket
        def route(raw):
            signal=json.loads(raw)
            kind=signal['type']
            if kind=='HEARTBEAT':return
            assert kind in ['OFFER','ANSWER','CANDIDATE'],kind
            if kind=='OFFER':self.offers+=1
            target=signal['dst']
            if target in self.peers:
                self.peers[target].send(json.dumps({**signal,'src':peer}))
            elif kind=='OFFER':
                socket.send(json.dumps({'type':'EXPIRE','src':target}))
        def closed(*args):
            self.peers.pop(peer,None)
        socket.on_message(route)
        socket.on_close(closed)
        socket.send(json.dumps({'type':'OPEN'}))

def bundle(public):
    script=source.replace('__PUBLIC__','true' if public else 'false')
    return subprocess.check_output(['node','--input-type=module','-e',build],input=script.encode(),cwd=root)

def snapshot(page):
    return page.evaluate('''()=>{
      const {phase,role,status,requests,members}=party.state
      return {phase,role,status,requests:requests.length,members:members.length}
    }''')

def wait(page,test,timeout=25000):
    try:
        page.wait_for_function('()=>{const s=party.state;return ('+test+')||s.phase==="error"}',polling=40,timeout=timeout)
    except Exception as ex:
        raise AssertionError((test,snapshot(page))) from ex
    if not page.evaluate('()=>{const s=party.state;return '+test+'}'):
        raise AssertionError((test,snapshot(page)))

def run(browser,public):
    script=bundle(public)
    broker=Broker()
    errors=[]
    pages=[]
    def client(url=base):
        context=browser.new_context(service_workers='block')
        if not public:context.route_web_socket('**',broker.connect)
        def respond(route):
            if route.request.url==base+'party.js':
                route.fulfill(body=script,content_type='application/javascript')
            else:
                route.fulfill(body='<!doctype html><meta charset=utf-8><script src=party.js></script>',content_type='text/html')
        context.route(base+'**',respond)
        page=context.new_page()
        page.on('pageerror',lambda err:errors.append(str(err)[:200]))
        pages.append(page)
        page.goto(url)
        assert page.evaluate("party.state.phase==='idle'&&log.states.length===0")
        return page
    try:
        host=client()
        assert host.evaluate('host()')
        wait(host,"s.phase==='lobby'&&s.canStart")
        link=host.evaluate('invite()')
        assert link.startswith(base+'#room=')
        guest=client(link)
        if not public:assert len(broker.peers)==1
        assert guest.evaluate('apply()')
        wait(host,'s.requests.length===1')
        wait(guest,"s.phase==='waiting'&&!s.members.length&&s.settings.mode==='coop'")
        assert not guest.evaluate('party.send({x:2})')
        assert host.evaluate('party.approve(party.state.requests[0].id)')
        wait(guest,"s.phase==='lobby'&&s.members.length===2&&s.self===1")
        assert not host.evaluate('party.start({seed:1})')
        assert guest.evaluate('party.ready(true)')
        wait(host,'s.canStart&&s.members[1].look.fx===5')
        if not public:
            pending=client(link)
            assert pending.evaluate('apply()')
            wait(host,'s.requests.length===1')
            wait(pending,"s.phase==='waiting'")
        assert host.evaluate('party.start({seed:9381})')
        wait(guest,"s.phase==='playing'&&log.starts.length===1")
        assert guest.evaluate('log.starts[0][0]===9381')
        if not public:
            wait(pending,"s.status==='roomBusy'&&log.starts.length===0")
        assert guest.evaluate('party.send({input:7})')
        wait(host,'log.data.length===1')
        assert host.evaluate('log.data')==[[1,{'input':7}]]
        assert host.evaluate('party.send(new Uint8Array(16384).fill(23),1,true)')
        wait(guest,'log.data.length===1')
        assert guest.evaluate('log.data')==[[0,16384,23,23]]
        assert guest.evaluate('party.send(new Uint8Array([4,2]))')
        wait(host,'log.data.length===2')
        assert host.evaluate('log.data[1]')==[1,2,4,2]
        if not public:
            guest.evaluate('Object.values(signal.connections)[0][0].close()')
            wait(guest,"s.phase==='playing'&&log.states.includes('reconnecting')&&log.starts.length===1")
            wait(host,'s.members[1].online')
            assert guest.evaluate('party.send(new Uint8Array([2,4]))')
            wait(host,'log.data.length===3')
            assert host.evaluate('log.data[2]')==[1,2,2,4]
            assert broker.offers>=3
        assert host.evaluate('party.end()')
        wait(guest,"s.phase==='lobby'&&!s.members[1].ready&&log.ends.length===1")
        assert guest.evaluate('party.leave()')
        wait(host,'s.members.length===1&&s.canStart')
        assert host.evaluate('party.start({seed:88})&&party.end()')
        assert host.evaluate('party.leave()')
        assert not errors,errors
        print('PASS','PeerJS cloud' if public else 'isolated PeerJS signaling','WebRTC · explicit approval · readiness · 16 KiB · independent end · bot fill')
        if not public:print('PASS rejected pending applicant and restored a dropped data channel')
    finally:
        for page in reversed(pages):
            page.context.close()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--public',action='store_true')
    parser.add_argument('--browser',choices=['chrome','chromium','msedge'],default='chrome')
    args=parser.parse_args()
    with sync_playwright() as p:
        browser=p.chromium.launch(channel=None if args.browser=='chromium' else args.browser,headless=True,args=['--disable-background-networking','--mute-audio'])
        try:run(browser,args.public)
        finally:browser.close()

if __name__=='__main__':main()

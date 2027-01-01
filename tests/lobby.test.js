import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {openSync} from 'fontkit'
import {fileURLToPath} from 'node:url'
import {runInNewContext} from 'node:vm'
import {buildSync,transformSync} from 'esbuild'
import {bindLobby,isRoyale,languages,lobbyArenas,lobbyLevels,lobbyLink,lobbyModes,lobbyWords,paintLobby,promotionalDevice,promotionalURL} from '../src/lobby-menu.js'
import {t,translate} from '../src/language.js'
import {progressTrack} from '../src/loading.js'
import {avatarKind,characterArt,humans,isAnimal,newAnimal,portraitCell,rotation,species} from '../src/species.js'
import {equip,forFace,freshLocker} from '../src/wardrobe.js'

const page=readFileSync(new URL('../site/index.html',import.meta.url),'utf8')
const html=page.slice(page.indexOf('<main'),page.indexOf('</main>'))
const script=buildSync({entryPoints:[fileURLToPath(new URL('../src/lobby.js',import.meta.url))],
  bundle:true,write:false,format:'iife',minify:true,metafile:true})
const boot=script.outputFiles[0].text

function lobby(query='',device={},offline=false,reduced=false,decode){
  const listeners={}
  const node=(dataset={})=>({dataset,style:{},classList:{toggle(){}},setAttribute(k,v){this[k]=String(v)},addEventListener(k,fn){listeners[k]=fn},
    hasAttribute(k){return k==='data-package'&&offline},removeAttribute(k){delete this[k]},
    focus(){this.focused=true},select(){this.selected=true}})
  const elements=Object.fromEntries([...html.matchAll(/\bid="(\w+)"/g)].map(([,id])=>[id,node()]))
  for(const [,id,attributes] of html.matchAll(/\bid="(\w+)"([^>]*)>/g)){
    elements[id].disabled=/\bdisabled\b/.test(attributes)
    elements[id].hidden=/\bhidden\b/.test(attributes)
  }
  const proofMark={...node(),id:'wordmark'},proof={...node(),classList:new Set(),querySelector:()=>proofMark}
  const title={...node(),cloneNode:()=>proof,before:el=>{elements.duplicate=el}}
  elements.front.querySelector=selector=>selector==='.titleArt'?title:null
  const layers=[node(),node()]
  Object.assign(elements.portraits,{children:layers,firstElementChild:layers[0],lastElementChild:layers[1],
    querySelector:selector=>layers[selector==='b'?1:0],querySelectorAll:()=>layers})
  const fields={}
  for(const kind of ['t','label']){
    fields['[data-'+kind+']']=[...html.matchAll(new RegExp('data-'+kind+'="([\\w-]+)"','g'))].map(([,k])=>node({[kind]:k}))
  }
  const querySelectorAll=k=>fields[k]||[]
  elements.front.querySelectorAll=querySelectorAll
  const head=[],style={}
  elements.launch=node({client:'app.js',styles:page.match(/data-styles="([^"]+)"/)[1]})
  elements.launch.src=offline?'file:///Game/data/lobby.js':'https://example.test/lobby.js'
  elements.promoAction=fields['[data-t]'].find(el=>el.dataset.t==='copyLink')
  elements.modes.children=lobbyModes.map(mode=>node({mode}))
  const document={...node(),documentElement:{lang:'en',style:{setProperty(k,v){style[k]=v}}},body:node(),
    head:{append(child){head.push(child)}},createElement:tag=>({...node(),tag}),getElementById:k=>elements[k],querySelectorAll}
  const location={search:query.split('#')[0],href:(offline?'file:///Game/Start.html':'https://example.test/')+query,replace(s){this.href=s}}
  const matchMedia=q=>({matches:reduced&&q.includes('prefers-reduced-motion')})
  let timerId=0,now=0
  const timers=new Map(),requests=[]
  class Image{
    set src(url){this.url=url;requests.push(String(url))}
    get src(){return this.url}
    async decode(){if(decode)await decode(this.src);this.complete=true;this.naturalWidth=1920}
  }
  async function advance(ms){
    await new Promise(resolve=>setImmediate(resolve))
    const end=now+ms
    while(timers.size){
      const [id,item]=[...timers].sort((a,b)=>a[1].deadline-b[1].deadline)[0]
      if(item.deadline>end)break
      now=item.deadline
      timers.delete(id)
      item.fn()
      await new Promise(resolve=>setImmediate(resolve))
    }
    now=end
  }
  const history={state:{},replaceState(state,_,url){assert.equal(state,this.state);location.href=url.href}}
  runInNewContext(boot,{document,location,history,URL,URLSearchParams,navigator:device,matchMedia,Image,POLYU_RELEASE:offline,
    clearTimeout:id=>timers.delete(id),setTimeout(fn,ms){
      const id=++timerId
      timers.set(id,{fn,deadline:now+ms})
      return id
    }})
  const read=k=>fields['[data-t]'].find(el=>el.dataset.t===k).textContent
  return {document,location,elements,listeners,read,head,style,advance,timers,proofMark,requests,layers}
}

test('The lobby loads before the game and every early control uses the shared dictionary',()=>{
  assert.match(page,/<script [^>]*src="lobby.js"[^>]*data-client="app.js"/)
  assert.doesNotMatch(page,/(?:src|href)="(?:app.js|locker.css|party.css|cartography.css)"/)
  assert.ok(page.indexOf('id="online"')>=0&&page.indexOf('id="online"')<page.indexOf('id="modes"'))
  const mark=html.split('id="wordmark"')[1].split('</h1>')[0].split('lang="en">')[1]
  assert.equal(mark.replace(/<[^>]+>/g,''),'PolyU Battleground')
  assert.deepEqual([...mark.matchAll(/<b>(.)<\/b>/g)].map(([,letter])=>letter),['P','U','B','g'])
  assert.deepEqual([...html.matchAll(/data-mode="(\w+)"/g)].map(([,id])=>id),lobbyModes)
  assert.deepEqual([...html.matchAll(/data-mode="(\w+)" aria-pressed="true"/g)].map(([,id])=>id),['royale'])
  for(const [,id] of html.matchAll(/data-(?:label|t)="([\w-]+)"/g)){
    assert.ok(Object.hasOwn(lobbyWords,id),id)
    assert.equal(lobbyWords[id].length,languages.length)
  }
  const sources=Object.keys(script.metafile.inputs).map(p=>p.replaceAll('\\','/').split('/').pop()).sort()
  assert.deepEqual(sources,['lobby-menu.js','lobby.js','picker.js','posters.js','species.js'])
  assert.ok(boot.length<18432,'Unexpected launch bundle size '+boot.length)
  assert.doesNotMatch(page,/<select\b/i)
})

test('The visible vector title and its accessible text highlight the same four letters',()=>{
  const mark=readFileSync(new URL('../site/wordmark.svg',import.meta.url),'utf8')
  const chinese=readFileSync(new URL('../site/wordmark-zh.svg',import.meta.url),'utf8')
  const title='PolyU Battleground'
  const letters=title.replaceAll(' ','').split('')
  assert.ok(mark.includes('aria-label="'+title+'"'))
  assert.match(chinese,/理大战场.*理大戰場/)
  for(const source of [mark,chinese]){
    assert.doesNotMatch(source,/<(?:text|image|script|metadata|foreignObject)\b|\/Users\/|file:\/\//i)
    assert.match(source,/stroke="#ffffff"/i)
    assert.match(source,/fill="#a02337"/i)
    assert.match(source,/fill="#ff6942"/i)
  }
  const painted=[...mark.matchAll(/<use [^>]*href="#s(\d+)"[^>]*fill="(#[0-9a-f]+)"/gi)]
  assert.equal(painted.length,letters.length)
  for(const [i,match] of painted.entries()){
    assert.equal(+match[1],i)
    assert.equal(match[2].toLowerCase(),'PUBg'.includes(letters[i])?'#a02337':'#ff6942',letters[i])
  }
})

test('Each entry preserves the intended mode, difficulty, language and area',()=>{
  const parse=query=>lobbyLink(new URLSearchParams(query))
  assert.deepEqual(parse(''),{})
  assert.deepEqual(parse('?lang=fr&arena=north&level=super&mode=unknown'),{})
  assert.deepEqual(parse('?arena=switchyard'),{mode:'campaign',arena:'switchyard'})
  for(const legacy of ['relay','clash','range'])assert.equal(parse('?mode='+legacy).mode,'campaign')
  assert.equal(parse('?party=multi').mode,'squad')
  assert.equal(parse('?mode=royale&party=multi').mode,'squad')
  assert.equal(parse('?mode=relay&party=multi').mode,'coop')
  for(const mode of lobbyModes)for(const arena of lobbyArenas)for(const lang of languages)for(const level of lobbyLevels){
    const entry={mode,arena,lang,level}
    assert.deepEqual(parse(entry),entry)
  }
})

test('The select responds within the input event, even while the main script and fonts are absent',()=>{
  const {document,elements:e,read}=lobby()
  assert.equal(document.body.dataset.menuMode,'royale')
  assert.equal(e.arena.textContent,'PolyU Main Campus')
  assert.equal(e.front.pendingLobby.lang,undefined)
  for(const i of [1,2,0,2,1]){
    e.language.value=languages[i]
    e.language.oninput()
    assert.equal(document.documentElement.lang,languages[i])
    assert.equal(document.title,['PolyU Battleground','理大战场','理大戰場'][i])
    assert.equal(read('school')+read('titleTail'),i?document.title:'')
    assert.equal(e.action.textContent,lobbyWords.game[i])
    for(const key of [...lobbyModes,'short','settings','online','store','loading'])assert.equal(read(key),lobbyWords[key][i])
    assert.equal(e.front.pendingLobby.lang,languages[i])
    e.language.onchange()
    for(const b of e.modes.children){
      const mode=b.dataset.mode
      b.onclick()
      assert.equal(e.details.textContent,lobbyWords[mode+'Info'][i].replace('#',mode==='squad'?50:200))
      assert.equal(e.population.hidden,!isRoyale(mode))
      assert.equal(e.modes.children.filter(k=>k['aria-pressed']==='true').length,1)
      assert.equal(b['aria-pressed'],'true')
      assert.equal(e.location.disabled,isRoyale(mode))
      assert.equal(e.following.hidden,isRoyale(mode))
    }
  }
})

test('Royale player counts lock on confirmation before loading, survive translation and keep the invitation URL intact',()=>{
  const {elements:e,location}=lobby('?mode=squad&lang=en&players=143&view=third#room=SDHE2Z5T')
  const {players,playerLock}=e
  assert.equal(players.value,'143')
  assert.equal(players.readOnly,true)
  assert.ok(e.details.textContent.includes('36'))
  assert.equal(playerLock.textContent,'Edit')
  playerLock.onclick()
  assert.equal(players.readOnly,false)
  assert.ok(players.focused&&players.selected)
  for(const value of ['','NaN','1e2','234','99','0100','100.5','-100','2000']){
    players.value=value
    players.oninput()
    assert.equal(playerLock.disabled,true)
    assert.equal(players['aria-invalid'],'true')
    playerLock.onclick()
    assert.equal(e.front.pendingLobby.players,undefined)
    assert.equal(players.readOnly,false)
  }
  for(const i of [1,2,0]){
    e.language.value=languages[i]
    e.language.oninput()
    assert.equal(e.details.textContent,lobbyWords.invalidCount[i])
    assert.equal(playerLock.textContent,lobbyWords.lockCount[i])
  }
  const type=n=>{players.value=String(n);players.oninput()}
  for(let n=100;n<=200;n++){
    if(players.readOnly)playerLock.onclick()
    type(n)
    assert.equal(playerLock.disabled,false)
    assert.equal(players['aria-invalid'],'false')
    assert.equal(e.details.textContent,'Confirm players')
    if(n%2)playerLock.onclick()
    else players.onkeydown({key:'Enter',preventDefault(){}})
    assert.equal(e.front.pendingLobby.players,n)
    assert.ok(e.details.textContent.includes(Math.ceil(n/4)))
    assert.equal(players.readOnly,true)
    assert.equal(playerLock.textContent,'Edit')
    const url=new URL(location.href)
    assert.deepEqual(url.searchParams.getAll('players'),[String(n)])
    assert.equal(url.searchParams.get('view'),'third')
    assert.equal(url.hash,'#room=SDHE2Z5T')
    assert.equal(e.play.disabled,true)
    assert.equal(e.online.disabled,true)
  }
  const refreshed=lobby(new URL(location.href).search)
  assert.equal(refreshed.elements.players.readOnly,true)
  assert.equal(refreshed.elements.players.value,'200')
  assert.equal(lobbyLink(new URLSearchParams('players=100.0')).players,undefined)
})

test('An unconfirmed count survives the transition from preloading to the full game and stays separate from campaign settings',context=>{
  const {elements:e,document}=lobby()
  assert.equal(e.players.value,'200')
  assert.ok(!e.players.readOnly)
  e.players.value='127'
  e.players.oninput()
  assert.equal(e.front.pendingLobby.players,undefined)
  globalThis.document=document
  context.after(()=>{translate('en');delete globalThis.document})
  const p={mode:'royale',players:200,lang:'en',level:'normal',arena:'canopy'}
  bindLobby(()=>p,patch=>{Object.assign(p,patch);paintLobby(p,t)})
  paintLobby(p,t)
  assert.equal(e.players.value,'127')
  assert.equal(e.details.textContent,'Confirm players')
  e.modes.children[3].onclick()
  assert.ok(e.population.hidden)
  assert.equal(e.details.textContent,t('coopInfo'))
  e.modes.children[1].onclick()
  assert.equal(e.players.value,'127')
  assert.ok(!e.population.hidden)
  e.playerLock.onclick()
  assert.equal(e.players.readOnly,true)
  assert.equal(p.players,127)
  assert.ok(e.details.textContent.includes('32'))
  e.modes.children[0].onclick()
  assert.ok(e.details.textContent.includes('127'))
  p.players=133
  paintLobby(p,t)
  assert.equal(e.players.value,'133')
  assert.equal(e.players.readOnly,true)
})

test('Early changes survive script handoff and duplicate input/change events are harmless',context=>{
  const {document,elements:e,listeners}=lobby('?mode=squad&lang=zh-Hant')
  assert.equal(e.arena.textContent,'理大主校園')
  e.modes.children[2].onclick()
  e.previous.onclick()
  e.language.value='zh-Hans'
  e.language.oninput()
  e.level.value='easy'
  e.level.onchange()
  const p={...e.front.pendingLobby}
  assert.deepEqual(p,{mode:'campaign',arena:'highrise',lang:'zh-Hans',level:'easy'})
  globalThis.document=document
  context.after(()=>{translate('en');delete globalThis.document})
  let changes=0
  const update=()=>{translate(p.lang);paintLobby(p,t)}
  bindLobby(()=>p,patch=>{Object.assign(p,patch);changes++;update()})
  delete e.front.pendingLobby
  listeners.load()
  assert.notEqual(e.progress.hidden,true)
  update()
  assert.equal(e.arena.textContent,'李嘉诚楼')
  e.language.value='zh-Hant'
  e.language.oninput()
  e.language.onchange()
  assert.equal(changes,1)
  assert.equal(e.arena.textContent,'李嘉誠樓')
  e.location.onclick()
  assert.equal(e.arena.textContent,'大學廣場')
  e.following.onclick()
  assert.equal(e.arena.textContent,'創新樓')
  assert.equal(e.difficulty.textContent,'簡單')
})

test('A failed game request can be retried in the last selected language and mode',()=>{
  const {location,elements:e,listeners}=lobby('?mode=royale&party=multi&view=third')
  e.modes.children[2].onclick()
  listeners.error()
  e.language.value='zh-Hans'
  e.language.onchange()
  assert.equal(e.action.textContent,'重试')
  assert.equal(e.play.disabled,false)
  e.play.onclick()
  assert.deepEqual(Object.fromEntries(new URL(location.href).searchParams),{mode:'campaign',view:'third',lang:'zh-Hans'})
})

test('The desktop loader resolves scripts and styles from the launcher including offline subfolders',()=>{
  for(const offline of [true,false]){
    const {head,document}=lobby('',{},offline)
    const base=offline?'file:///Game/data/':'https://example.test/'
    assert.equal(document.body.dataset.entry,'desktop')
    assert.deepEqual(head.filter(n=>n.rel==='stylesheet').map(n=>n.href),['cartography.css','locker.css','party.css','divine.css'].map(name=>base+name))
    const app=head.at(-1)
    assert.equal(app.tag,'script')
    assert.equal(app.id,'client')
    assert.equal(app.src,base+'app.js')
    assert.equal(app.type,offline?undefined:'module')
  }
})

test('Touch devices get the poster, including desktop-mode iPads, while desktop hybrids keep the game',()=>{
  const coarse=q=>({matches:q.includes('coarse')})
  const fine=q=>({matches:q.includes('fine')||q.includes('hover')})
  for(const device of [{userAgent:'Android 14; Tablet'},{userAgent:'Mobile Safari'},{userAgent:'iPhone'},{userAgent:'iPad'},
    {userAgentData:{mobile:true}},{userAgentData:{mobile:false,platform:'Android'}},
    {platform:'MacIntel',maxTouchPoints:5},{userAgent:'Macintosh',maxTouchPoints:5}]){
    assert.equal(promotionalDevice(device,fine),true)
    const {head,document,elements,style}=lobby('?mode=campaign&lang=zh-Hant',device)
    assert.equal(head.length,0)
    assert.equal(elements.front.pendingLobby,undefined)
    assert.equal(document.body.dataset.state,'promo')
    assert.equal(style['--load-progress'],'100%')
    assert.equal(document.title,'理大戰場')
  }
  assert.equal(promotionalDevice({maxTouchPoints:5},coarse),true)
  assert.equal(promotionalDevice({platform:'MacIntel',maxTouchPoints:0},fine),false)
  assert.equal(promotionalDevice({userAgent:'Windows NT 10.0; Win64; x64',maxTouchPoints:10},()=>({matches:true})),false)
  assert.equal(promotionalDevice({userAgent:'CrOS x86_64',maxTouchPoints:10},fine),false)
})

test('A mobile visitor can share a valid invitation without starting a connection or copying private paths',async()=>{
  const device={userAgent:'iPhone'}
  let copied
  device.clipboard={async writeText(value){copied=value}}
  const {document,elements:e,read,head}=lobby('?mode=coop&animal=red-panda&outfit=014#room=abcd-23yz',device,true)
  for(const [i,lang] of languages.entries()){
    e.language.value=lang
    e.language.oninput()
    e.language.onchange()
    assert.equal(document.documentElement.lang,lang)
    assert.equal(read('desktopOnly'),lobbyWords.desktopOnly[i])
    assert.equal(e.promoAction.textContent,lobbyWords.copyLink[i])
    await e.promoCopy.onclick()
    assert.equal(e.promoAction.textContent,lobbyWords.copiedLink[i])
    const target=new URL(copied)
    assert.equal(target.origin+target.pathname,'https://ottonicolo.github.io/PolyU-Battleground/')
    assert.equal(target.searchParams.get('mode'),'coop')
    assert.equal(target.searchParams.get('animal'),'red-panda')
    assert.equal(target.searchParams.get('outfit'),'014')
    assert.equal(target.searchParams.get('lang')||'en',lang)
    assert.equal(target.hash,'#room=ABCD23YZ')
    assert.equal(head.length,0)
  }
  delete device.clipboard
  await e.promoCopy.onclick()
  assert.equal(e.promoLink.hidden,false)
  assert.equal(e.promoLink.selected,true)
  assert.equal(e.promoLink.value,copied)
  assert.equal(promotionalURL('https://example.test/?private=123#room=bad','en'),'https://ottonicolo.github.io/PolyU-Battleground/')
  assert.equal(promotionalURL('http://localhost:333/a/?outfit=0010#room=ABCD23YZ','en'),'http://localhost:333/a/?outfit=0010#room=ABCD23YZ')
})

test('Promotional links preserve each playable animal and drop unknown values',()=>{
  const base='https://ottonicolo.github.io/PolyU-Battleground/'
  for(const name of species){
    const href=base+'?lang=en&animal='+name
    assert.equal(promotionalURL(href,'en'),href)
  }
  for(const name of ['','unknown','panda%20fox','red_panda'])assert.equal(promotionalURL(base+'?animal='+name,'en'),base)
})

test('The bundled Chinese font covers all interface, tutorial and map text',()=>{
  const font=openSync(fileURLToPath(new URL('../site/cjk.woff2',import.meta.url)))
  const src=new URL('../src/',import.meta.url)
  const files=readdirSync(src).filter(k=>k.endsWith('.js')).map(k=>new URL(k,src))
  const text=page+files.map(file=>readFileSync(file,'utf8')).join('')
  const missing=[...new Set(text.match(/[\u3000-\u9fff\uff00-\uffff]/gu))]
    .filter(c=>!font.hasGlyphForCodePoint(c.codePointAt(0)))
  assert.equal(missing.length,0,'Refresh site/cjk.woff2 with tools/interface_font.py for '+missing.join(''))
})

test('All five difficulty choices render in order and default to Normal',()=>{
  const markup=html.split('<game-choice id="level"')[1].split('</game-choice>')[0]
  const choices=[...markup.matchAll(/<option value="(\w+)" data-t="(\w+)"( selected)?>(\w+)<\/option>/g)]
  assert.deepEqual(choices.map(m=>m[1]),['friendly','easy','normal','hard','expert'])
  assert.deepEqual(choices.map(m=>m[2]),lobbyLevels)
  assert.deepEqual(choices.filter(m=>m[3]).map(m=>m[1]),['normal'])
  const labels=[['Friendly','Easy','Normal','Hard','Pro'],['友好','简单','普通','困难','专业'],['友好','簡單','普通','困難','專業']]
  assert.deepEqual(choices.map(m=>m[4]),labels[0])
  for(const [i,lang] of languages.entries()){
    const {elements:e}=lobby('?lang='+lang)
    assert.equal(e.level.value,'normal')
    assert.equal(e.difficulty.textContent,labels[i][2])
    for(const [j,level] of lobbyLevels.entries()){
      e.level.value=level
      e.level.oninput()
      e.level.onchange()
      assert.equal(e.front.pendingLobby.level,level)
      assert.equal(e.difficulty.textContent,labels[i][j])
    }
  }
})

test('Play and saved matches are locked during launch and loading has one accessible title',async()=>{
  for(const release of [false,true]){
    const {elements:e,document,advance,proofMark}=lobby('',{},release)
    assert.equal(e.play.disabled,true)
    assert.equal(e.continue.disabled,true)
    assert.equal(e.avatarChoice.hidden,true)
    await advance(1)
    assert.ok(species.includes(document.body.dataset.cover))
    assert.equal(e.speciesChoice.hidden,true)
    assert.equal(e.duplicate['aria-hidden'],'true')
    assert.ok(e.duplicate.classList.has('proof'))
    assert.equal(proofMark.id,undefined)
    for(let i=0;i<6;i++){
      await advance(1200)
      e.language.value=languages[i%3]
      e.language.oninput()
      e.modes.children[i%4].onclick()
      assert.equal(e.play.disabled,true)
      assert.equal(e.continue.disabled,true)
      assert.equal(e.avatarChoice.hidden,true)
    }
    await advance(1)
    assert.ok(species.includes(document.body.dataset.cover))
    assert.equal(e.speciesChoice.hidden,true)
  }
})

test('Only animals rotate during loading and the selected cover stays still when ready',async()=>{
  assert.match(html,/<div id="portraits" aria-hidden="true"><i><\/i><b><\/b><\/div>/)
  const {document,advance,timers,layers,elements,requests}=lobby()
  const active=()=>{
    const index=Number(elements.portraits.dataset.layer)
    assert.ok([0,1].includes(index))
    const name=species[Number(layers[index].dataset.species)]
    assert.ok(name)
    assert.equal(document.body.dataset.cover,name)
    return name
  }
  await advance(100)
  const first=active()
  await advance(2500)
  assert.equal(active(),first)
  const keys=[first]
  for(let i=1;i<12;i++){
    await advance(i===1?600:3800)
    keys.push(active())
  }
  assert.deepEqual([...keys].sort(),[...species].sort())
  assert.ok(requests.every(url=>!/campaign[.]webp|royale[.]webp/.test(url)))
  document.body.dataset.loaded='true'
  await advance(16000)
  assert.equal(active(),keys.at(-1))
  assert.equal(timers.size,0)
  const reduced=lobby('',{},false,true)
  await reduced.advance(1)
  const key=reduced.document.body.dataset.cover
  await reduced.advance(15400)
  assert.ok(species.includes(key))
  assert.equal(reduced.document.body.dataset.cover,key)
  assert.equal(reduced.timers.size,0)
  const promo=lobby('',{userAgent:'Mobile Safari'})
  await promo.advance(15400)
  assert.equal(promo.document.body.dataset.entry,'promo')
  assert.equal(promo.document.body.dataset.cover,undefined)
  assert.equal(promo.timers.size,0)
  const retry=lobby()
  retry.listeners.error()
  await retry.advance(5600)
  assert.equal(retry.timers.size,0)
  assert.equal(retry.elements.play.disabled,false)
  assert.equal(retry.elements.action.textContent,'Retry')
  assert.equal(retry.elements.continue.disabled,true)
})

test('Late and failed image decodes never replace the last chosen cover or blank a visible layer',async()=>{
  const pending=[]
  const read=url=>new Promise((resolve,reject)=>pending.push({url,resolve,reject}))
  const {document,advance,timers,elements,layers}=lobby('',{},true,false,read)
  const root=elements.portraits
  const cover=()=>document.body.dataset.cover
  const current=()=>layers[+root.dataset.layer].style.backgroundImage
  const first=cover()
  assert.equal(pending.length,1)
  assert.match(current(),/file:\/\/\/Game\/data\/covers\//)
  await advance(3100)
  assert.equal(cover(),first)
  assert.equal(pending.length,1)
  pending[0].reject(new Error('missing cover'))
  await advance(3801)
  assert.equal(cover(),first)
  assert.equal(pending.length,2)
  document.body.dataset.loaded='true'
  const male=root.slides.select('male')
  const female=root.slides.select('female')
  await root.slides.select('female')
  assert.equal(pending.length,4)
  assert.match(pending[2].url,/\/royale\.webp$/)
  assert.match(pending[3].url,/\/campaign\.webp$/)
  pending[3].resolve()
  await female
  assert.equal(cover(),'female')
  assert.match(current(),/\/campaign\.webp/)
  pending[1].resolve()
  pending[2].resolve()
  await male
  await advance(16000)
  assert.equal(cover(),'female')
  assert.equal(timers.size,0)
  const dog=root.slides.select('dog')
  pending[4].reject(new Error('try again'))
  await dog
  assert.equal(cover(),'female')
  const retry=root.slides.select('dog')
  pending[5].resolve()
  await retry
  assert.equal(cover(),'dog')
  assert.equal(layers[+root.dataset.layer].dataset.species,'2')
  assert.match(current(),/\/covers\/dog\.webp/)
})

test('Animal is the initial choice and all twelve species have unique localized names',()=>{
  const part=html.split('<game-choice id="avatar"')[1].split('</game-choice>')[0]
  const options=[...part.matchAll(/<option value="(\w+)" data-t="(\w+)"( selected)?>/g)]
  assert.deepEqual(options.map(m=>m[1]),['animal','male','female','god'])
  assert.deepEqual(options.map(m=>m[2]),['animal','male','female','god'])
  assert.deepEqual(options.filter(m=>m[3]).map(m=>m[1]),['animal'])
  const animals=html.split('<game-choice id="species"')[1].split('</game-choice>')[0]
  const list=[...animals.matchAll(/<option value="(\d+)" data-t="([\w-]+)">/g)]
  assert.deepEqual(list.map(m=>+m[1]),species.map((_,i)=>i))
  assert.deepEqual(list.map(m=>m[2]),species)
  for(const [i,lang] of languages.entries()){
    const {read}=lobby('?lang='+lang)
    assert.equal(read('animal'),['Animal','小动物','小動物'][i])
    assert.equal(read('male'),['Male','男','男'][i])
    assert.equal(read('female'),['Female','女','女'][i])
    const labels=species.map(name=>read(name))
    assert.deepEqual(labels,species.map(name=>lobbyWords[name][i]))
    assert.equal(new Set(labels).size,12)
  }
})

test('The launch progress follows real requests without jumps and unlocks only on the final painted frame',async()=>{
  for(const hz of [30,60,120,165]){
    let next=1,now=0,previous=0,unlocked=false
    const queue=[],numbers=[0],position=[]
    const track=progressTrack((label,paint)=>{
      assert.equal(label,Math.floor(paint+1e-8))
      assert.ok(paint>previous&&paint-previous<=1.000001)
      if(label!==numbers.at(-1))numbers.push(label)
      position.push(paint)
      previous=paint
    },fn=>{queue.push(fn);return next++})
    function frame(elapsed=1000/hz){
      assert.equal(queue.length,1)
      now+=elapsed
      queue.shift()(now)
    }
    function settle(){
      let safety=0
      while(queue.length){frame();assert.ok(++safety<1400)}
    }
    const ready=track.load(2)
    ready.then(()=>{unlocked=true})
    assert.equal(track.done,false)
    assert.equal(track.value,0)
    frame()
    assert.equal(track.load(38),ready)
    frame(2000)
    for(const v of [0,12,32.4,NaN,-5,Infinity])track.load(v)
    settle()
    near(track.value,38)
    assert.equal(track.done,false)
    await Promise.resolve()
    assert.equal(unlocked,false)
    track.load(95)
    settle()
    near(track.value,95)
    await Promise.resolve()
    assert.equal(unlocked,false)
    assert.equal(track.load(101),ready)
    assert.equal(track.done,false)
    settle()
    assert.equal(track.done,true)
    assert.equal(track.value,100)
    await ready
    assert.equal(unlocked,true)
    assert.deepEqual(numbers,Array.from({length:101},(_,i)=>i))
    assert.ok(position.length>=100)
    track.load(0);track.load(100)
    assert.equal(queue.length,0)
  }
  function near(value,target){assert.ok(Math.abs(value-target)<1e-7)}
})

test('The animal cover queue visits all twelve species once per cycle without repeating across a shuffle',()=>{
  assert.deepEqual(species,['panda','red-panda','dog','cat','fox','rabbit','wolf','ox','sheep','lion','tiger','koala'])
  let seed=469102
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(const sample of [()=>0,()=>.999999999,random]){
    const next=rotation(sample)
    let previous
    for(let cycle=0;cycle<50;cycle++){
      const seen=new Set()
      for(let i=0;i<species.length;i++){
        const value=next()
        assert.notEqual(value,previous)
        assert.equal(seen.has(value),false)
        assert.ok(species.includes(value))
        seen.add(value)
        previous=value
      }
      assert.equal(seen.size,species.length)
    }
  }
})

test('Random animal selection, human faces, cover files and atlas cells share one face numbering scheme',()=>{
  const node={style:{},classList:{toggle(key,value){assert.equal(key,'speciesArt');node.pet=value}}}
  assert.equal(humans,8)
  for(const v of [NaN,null,-1,0,7,8.1,'9',20])assert.equal(isAnimal(v),false)
  for(let i=0;i<species.length;i++){
    for(const edge of [.001,.5,.999]){
      const face=newAnimal(()=>(i+edge)/species.length)
      assert.equal(face,i+humans)
      assert.equal(avatarKind(face),'animal')
      assert.equal(characterArt(face),species[i])
      portraitCell(node,face)
      const [x,y]=node.style.backgroundPosition.split(' ').map(parseFloat)
      assert.equal(node.pet,true)
      assert.ok(Math.abs(x-i%4*100/3)<.00001)
      assert.equal(y,Math.floor(i/4)*50)
    }
  }
  for(let face=0;face<humans;face++){
    const kind=face<4?'male':'female'
    assert.equal(avatarKind(face),kind)
    assert.equal(characterArt(face),kind)
    portraitCell(node,face)
    const [x,y]=node.style.backgroundPosition.split(' ').map(parseFloat)
    assert.equal(node.pet,false)
    assert.ok(Math.abs(x-face%4*100/3)<.00001)
    assert.equal(y,Math.floor(face/4)*100)
  }
})

test('Returning from a skipped introduction or the store always restores the Play button after warmup',async()=>{
  const script=transformSync(readFileSync(new URL('../src/app.js',import.meta.url),'utf8'),{format:'cjs'}).code
  for(const waiting of ['menu','store','download','painting']){
    const nodes=new Map(),frames=new Map(),style={}
    const noop=()=>{}
    let time=0,next=0,prepared=false,room,finish,seen=false,change,gate,previews=0,configures=0
    const city=new Promise(resolve=>finish=()=>{prepared=true;resolve()})
    function element(id){
      if(!nodes.has(id))nodes.set(id,{
        id,style:{},hidden:['avatarChoice','speciesChoice'].includes(id),disabled:['play','continue','online'].includes(id),
        dataset:{},children:[],classList:{add:noop,remove:noop,toggle:noop},
        querySelector:key=>element(id+' '+key),querySelectorAll:()=>[],setAttribute:noop,focus:noop,addEventListener:noop
      })
      return nodes.get(id)
    }
    const body=element('body')
    body.dataset={loaded:'false',state:'menu'}
    const document={body,documentElement:{style:{setProperty:(k,v)=>style[k]=v}},getElementById:element,querySelectorAll:()=>[]}
    const options={lang:'en',mode:'royale',arena:'canopy'}
    const profile={offline:false,options,locker:freshLocker(8),hasMatch:()=>false,configure:v=>Object.assign(options,v),
      dress(look){return !!(this.locker=equip(this.locker,look))}}
    const stage={prepared:()=>prepared,prepareCity:()=>city,configure:()=>configures++,preview:()=>previews++,select:noop,suspendCity:noop}
    const requestAnimationFrame=fn=>{frames.set(++next,fn);return next}
    async function advance(total){
      for(let i=0;i<total;i++){
        const callbacks=[...frames.values()]
        frames.clear()
        time+=16
        for(const fn of callbacks)fn(time)
        await new Promise(resolve=>setImmediate(resolve))
      }
    }
    const dependencies={
      avatarKind,characterArt,humans,isAnimal,portraitCell,species,forFace,
      createProfile:()=>profile,createSound:()=>({setVolume:noop,prepare:noop,unlock:noop,pause:noop}),
      controls:()=>({enter:noop,leave:noop,quit:noop}),hud:()=>({}),store:()=>({open:noop,close:noop}),
      partyRoom:(p,hooks)=>(room={...hooks,open:noop,progress:n=>{room.percent=n},link:{state:{}}}),
      lobbyLink:()=>({}),bindLobby:(get,apply,check)=>{change=apply;gate=check},previewLook:noop,translate:noop,paintLobby:noop,t:key=>key,
      firstVisit:()=>!seen,remember:()=>seen=true,practice:()=>({options:{mode:'campaign'},arena:{id:'canopy'}}),
      progressTrack:paint=>progressTrack(paint,requestAnimationFrame),
      initStage:async(canvas,p,progress)=>{progress(43);return stage}
    }
    runInNewContext(script,{
      document,location:{search:''},addEventListener:noop,URLSearchParams,require:()=>dependencies,
      requestAnimationFrame,cancelAnimationFrame:id=>frames.delete(id),clearTimeout,clearInterval,console,performance
    })
    await advance(4)
    assert.equal(element('play').disabled,true)
    assert.equal(element('continue').disabled,true)
    element('play').onclick()
    element('continue').onclick()
    assert.equal(body.dataset.state,'menu')
    if(waiting==='store'){
      element('store').onclick()
      await advance(4)
      element('exitStore').onclick()
    }else if(waiting!=='menu'){
      element('online').onclick()
      element('beginner').onclick()
      await advance(5)
      if(waiting==='painting'){finish();await advance(54)}
      assert.equal(body.dataset.state,'starting')
      element('introSkip').onclick()
      assert.equal(body.dataset.state,'room')
      room.back()
    }
    finish()
    await advance(250)
    assert.equal(body.dataset.state,'menu',waiting)
    assert.equal(body.dataset.loaded,'true',waiting)
    assert.equal(style['--load-progress'],'100%',waiting)
    assert.equal(room.percent,100,waiting)
    assert.equal(element('play').disabled,false,waiting)
    assert.equal(element('continue').disabled,false,waiting)
    assert.equal(element('avatarChoice').hidden,false,waiting)
    assert.equal(element('speciesChoice').hidden,false,waiting)
    assert.equal(element('avatar').value,'animal')
    assert.equal(element('species').value,'0')
    assert.equal(element('world').dataset.face,8)
    if(waiting==='menu'){
      const field=element('players'),population=element('population')
      const play=element('play'),online=element('online')
      field.dataset.pending='1'
      gate()
      assert.ok(play.disabled&&online.disabled)
      play.onclick()
      online.onclick()
      assert.equal(body.dataset.state,'menu')
      population.hidden=true
      gate()
      assert.ok(!play.disabled&&!online.disabled)
      population.hidden=false
      gate()
      assert.ok(play.disabled&&online.disabled)
      delete field.dataset.pending
      change({players:153})
      assert.ok(!play.disabled&&!online.disabled)
      assert.equal(options.players,153)
      assert.equal(previews,1)
      const before=configures
      for(const lang of languages)for(const mode of lobbyModes)for(const level of lobbyLevels)change({lang,mode,level})
      await advance(2)
      assert.equal(previews,1)
      assert.equal(configures,before)
      function pick(id,key,face){
        const target=element(id)
        const was=configures
        target.value=key
        target.oninput()
        target.onchange()
        assert.equal(configures,was+1)
        assert.equal(element('world').dataset.face,face)
        assert.equal(element('avatar').value,avatarKind(face))
        assert.equal(element('avatar').dataset.face,face)
        assert.equal(element('speciesChoice').hidden,!isAnimal(face))
        assert.equal(element('store').dataset.label,isAnimal(face)?'wardrobe':'store')
      }
      for(let i=1;i<12;i++)pick('species',String(i),8+i)
      pick('avatar','female',4)
      pick('avatar','male',0)
      pick('avatar','animal',19)
      assert.equal(previews,1)
    }
  }
})

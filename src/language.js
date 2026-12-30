const locales=['en','zh-Hans','zh-Hant']
const strings={
  station:['Hung Hom Station','红磡站','紅磡站'],
  hhb:['Hung Hom Bay Campus','红磡湾校园','紅磡灣校園'],
  place:['Hung Hom Campus','红磡主校园','紅磡主校園'],
  scene:['3D view of Hung Hom Campus','红磡主校园三维场景','紅磡主校園三維場景'],
  description:['Walk or fly through the Hung Hom campus of The Hong Kong Polytechnic University, starting at University Square.','从大学广场出发，步行、飞行或俯瞰香港理工大学红磡校园。','從大學廣場出發，步行、飛行或俯瞰香港理工大學紅磡校園。'],
  cover:['The clock tower and red brick buildings of University Square','大学广场的钟楼与红砖建筑','大學廣場的鐘樓與紅磚建築'],
  language:['Language','语言','語言'],
  short:['EN','简','繁'],
  tools:['Campus tools','校园工具','校園工具'],
  loading:['Loading','载入中','載入中'],
  preparing:['Preparing','准备中','準備中'],
  recovering:['Restoring','恢复中','復原中'],
  failed:['Could not load the campus. Check your connection and WebGL settings.','载入失败。请检查连接和 WebGL 设置。','載入失敗。請檢查網絡連線和 WebGL 設定。'],
  retry:['Retry','重试','重試'],
  enter:['Enter','进入','進入'],
  resume:['Resume','继续','繼續'],
  overview:['Overview','俯瞰','俯瞰'],
  flight:['Flying','飞行','飛行'],
  walk:['Walking','步行','步行'],
  air:['Airborne','腾空','騰空'],
  compass:[['N','NE','E','SE','S','SW','W','NW'],['北','东北','东','东南','南','西南','西','西北'],['北','東北','東','東南','南','西南','西','西北']],
  controls:['Controls','操作','操作'],
  help:['Help','校园帮助','校園說明'],
  close:['Close','关闭','關閉'],
  pause:['Pause','暂停','暫停'],
  touchUp:['Jump or ascend','跳跃或上升','跳躍或上升'],
  touchDown:['Sneak or descend','潜行或下降','潛行或下降'],
  mobileHelp:['Move with the left stick. Swipe on the right to look around. Tap ↑ to jump or double-tap to toggle flight. Hold ↑ to rise or ↓ to descend.','左侧移动，右侧转向。轻点 ↑ 跳跃，双击 ↑ 开关飞行。飞行时按住 ↑ 上升、↓ 下降。','左側移動，右側轉向。輕觸 ↑ 跳躍，連按兩次 ↑ 切換飛行。飛行時按住 ↑ 上升、↓ 下降。'],
  mobilePause:['Tap Ⅱ at the top right to pause.','轻点右上角的 Ⅱ 暂停。','輕觸右上角的 Ⅱ 暫停。'],
  sources:['Credits','来源','來源'],
  copyright:['© Lands Department · HKSAR Government · CSDI','© 香港特别行政区政府 · 地政总署 · CSDI','© 香港特別行政區政府 · 地政總署 · CSDI'],
  preview:['An independent tour of Hung Hom Campus. Some architectural and landscape details are approximate.','红磡校园独立漫游项目。部分建筑和景观细节为示意。','紅磡校園獨立漫遊項目。部分建築和景觀細節為示意。'],
  supplier:['3D map data from the Lands Department of the Hong Kong SAR Government, via the ','三维地图数据来自香港特别行政区政府地政总署，经','三維地圖數據來自香港特別行政區政府地政總署，經'],
  csdi:['CSDI Portal','空间数据共享平台','空間數據共享平台'],
  and:[' and ','和','和'],
  rights:['. The Government and relevant organisations retain their intellectual property rights in the data and all copies. Use and distribution are subject to the ','提供。政府及相关机构保留数据及所有副本的知识产权。使用及分发受','提供。政府及相關機構保留數據及所有副本的知識產權。使用及分發受'],
  terms:['CSDI terms','平台条款','平台條款'],
  end:['.','约束。','約束。'],
  notices:['Software and data notices','软件与数据声明','軟件及數據聲明'],
  movement:['Movement','移动','移動'],
  interface:['View and controls','视角与界面','視角與介面'],
  KeyW:['Forward','前进','前進'],
  KeyS:['Back','后退','後退'],
  KeyA:['Left','向左','向左'],
  KeyD:['Right','向右','向右'],
  Space:['Jump / Ascend','跳跃 / 上升','跳躍 / 上升'],
  ShiftLeft:['Sneak / Descend','潜行 / 下降','潛行 / 下降'],
  ControlLeft:['Sprint','疾跑','疾跑'],
  AltLeft:['Release cursor','释放鼠标','釋放滑鼠'],
  KeyM:['Overview / Return','俯瞰 / 返回','俯瞰 / 返回'],
  KeyR:['University Square','回到广场','回到廣場'],
  KeyH:['Keys','键位','按鍵'],
  KeyF:['Fullscreen','全屏','全螢幕'],
  F3:['Show FPS','显示帧率','顯示幀率'],
  doubleSprint:['Double-tap to sprint','连按两次疾跑','連按兩次疾跑'],
  doubleFly:['Double-tap to toggle flight','连按两次切换飞行','連按兩次切換飛行'],
  hold:['Hold','按住','按住'],
  release:['Release','松开','放開'],
  paused:['Pause and release cursor','暂停并释放鼠标','暫停並釋放滑鼠'],
  spaceKey:['Space','空格','空白鍵'],
  left:['Left ','左 ','左 '],
  right:['Right ','右 ','右 '],
  reset:['Reset keys','恢复默认','還原預設'],
  resetDone:['Default keys restored','已恢复默认键位','已還原預設按鍵'],
  clickLook:['Click the scene and move the mouse to look around.','单击画面，移动鼠标转向','按一下畫面，移動滑鼠轉向'],
  escRelease:['Press Esc to release the cursor.','Esc 释放鼠标','Esc 釋放滑鼠'],
  keyHint:['Click a key to change it','点击键帽更改按键','按一下鍵帽更改按鍵'],
  waiting:['Waiting for a key','等待按键','等待按鍵'],
  choose:['Press a new key or Esc to cancel','按下新键，Esc 取消','按下新鍵，Esc 取消'],
  onlyOne:['Press one key or Esc to cancel','请按一个键，Esc 取消','請按一個鍵，Esc 取消'],
  another:['Try a different key or Esc to cancel','请换一个键，Esc 取消','請換一個鍵，Esc 取消'],
  temporary:[' (this session only)','，仅本次生效','，僅本次生效'],
  swapped:['Swapped {0} and {1}','已交换「{0}」和「{1}」','已交換「{0}」和「{1}」'],
  changed:['{0} set to {1}','{0}已设为 {1}','{0}已設為 {1}'],
  readKey:['{0}, {1}','{0}，{1}','{0}，{1}'],
  stick:['Left stick to move','左侧移动','左側移動'],
  swipe:['Swipe on the right to look','右侧转向','右側轉向'],
  tapJump:['Tap ↑ to jump','轻点 ↑ 跳跃','輕觸 ↑ 跳躍'],
  tapFly:['Double-tap ↑ to fly','双击 ↑ 飞行','連按兩次 ↑ 飛行'],
  tapUp:['Hold ↑ to rise','按住 ↑ 上升','按住 ↑ 上升'],
  tapDown:['Hold ↓ to descend','按住 ↓ 下降','按住 ↓ 下降'],
  sprintHint:['to sprint','疾跑','疾跑'],
  releaseHint:['to release the cursor','释放鼠标','釋放滑鼠'],
  move:['Move','移动','移動'],
  look:['Mouse to look','鼠标转向','滑鼠轉向'],
  jump:['Jump','跳跃','跳躍'],
  double:['Double-tap','双击','連按兩次'],
  fly:['to fly','飞行','飛行'],
  rise:['Ascend','上升','上升'],
  descend:['Descend','下降','下降'],
  land:['to stop flying','取消飞行','取消飛行'],
  back:['Return','返回','返回'],
  restore:['to look around','恢复视角','恢復視角']
}
let index=0
const storageKey='openpolyu.lang'
export function t(key,...values){
  const value=strings[key][index]
  return values.length?value.replace(/\{(\d+)\}/g,(_,n)=>values[n]):value
}
export function languages(change){
  const url=new URL(location.href),select=document.getElementById('language')
  const spawn=url.searchParams.get('start')
  if(spawn==='station'||spawn==='hhb')strings.place=strings[spawn]
  let initial=url.searchParams.get('lang')
  if(!locales.includes(initial)){
    try{initial=localStorage.getItem(storageKey)}catch{}
  }
  function apply(locale){
    index=Math.max(0,locales.indexOf(locale))
    select.value=document.documentElement.lang=locales[index]
    document.title='OpenPolyU 3D · '+t('place')
    for(const el of document.querySelectorAll('[data-text]'))el.textContent=t(el.dataset.text)
    for(const el of document.querySelectorAll('[data-label]'))el.setAttribute('aria-label',t(el.dataset.label))
    for(const el of document.querySelectorAll('meta[data-content]'))el.content=el.dataset.content==='title'?document.title:t(el.dataset.content)
    change()
  }
  apply(initial)
  select.addEventListener('change',()=>{
    apply(select.value)
    try{localStorage.setItem(storageKey,select.value)}catch{}
    const next=new URL(location.href)
    next.searchParams.set('lang',select.value)
    try{history.replaceState(history.state,'',next)}catch{}
    select.blur()
  })
}

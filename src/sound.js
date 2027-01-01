const profiles={
  rifle:{reload:1.975,core:102,flare:932,snap:3280,spring:706,delay:.053,tail:.395,level:.60},
  smg:{reload:1.55,core:152,flare:1508,snap:5180,spring:985,delay:.032,tail:.259,level:.46},
  marksman:{reload:2.29,core:68,flare:773,snap:2580,spring:434,delay:.094,tail:.612,level:.70},
  pistol:{reload:1.275,core:129,flare:1263,snap:4070,spring:1225,delay:.068,tail:.351,level:.53}
}
const levels={
  empty:.14,reload:.27,draw:.21,hit:.32,hurt:.41,kill:.42,
  step:.13,jump:.17,land:.25,link:.26,break:.32,pulse:.21,
  start:.36,buy:.24,win:.41,lose:.36,click:.11,
  prism:.21,comet:.32,starburst:.47,solar:.52
}
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,Number(v)||0))
const tau=Math.PI*2,rate=32000

function synth(context,type,profile,head,variant){
  let seed=62435+variant*619+profile.spring
  const random=()=>{
    seed^=seed<<13
    seed^=seed>>>17
    seed^=seed<<5
    return seed/2147483648
  }
  const samples=new Float32Array(Math.ceil(rate*(type==='reload'?profile.reload+.075:.84)))
  let count=0
  function layer(time,duration,amplitude,attack,fall,wave){
    const from=Math.round(time*rate),size=Math.round(duration*rate)
    const slope=1/(attack*rate),decay=Math.exp(-fall/size)
    count=Math.max(count,from+size)
    for(let i=0;i<size;i++){
      samples[from+i]+=amplitude*wave()*Math.min(1,i*slope,(size-i-1)/118)
      amplitude*=decay
    }
  }
  function pulse(time,len,amp,initial,end,depth=0,attack=.0014,fall=5.7){
    const glide=Math.exp(-4.8/(rate*len))
    let phase=0,delta=initial-end
    layer(time,len,amp,attack,fall,()=>{
      phase+=(end+delta)*(tau/rate)
      delta*=glide
      return Math.sin(phase+(depth?depth*Math.sin(phase*2.37):0))
    })
  }
  function air(time,len,amp,lower,upper,attack=.001,fall=5.1){
    const lo=1-Math.exp(-tau*lower/rate),hi=1-Math.exp(-tau*upper/rate)
    let l=0,h=0
    layer(time,len,amp,attack,fall,()=>{
      h+=(random()-h)*hi
      l+=(h-l)*lo
      return h-l
    })
  }
  function latch(time,frequency,amp){
    pulse(time,.031,.64*amp,frequency*1.94,frequency,.26,.0005)
    pulse(time+.003,.054,.25*amp,frequency*3.121,frequency*2.79,.14,.0005)
    air(time,.033,amp,1900,10400,.0004)
    air(time+.009,.026,amp*.73,400,4140)
  }
  const {core,flare,snap,spring,delay,tail}=profile
  switch(type){
    case 'prism':
      pulse(0,.158,.58,1160,521,.17,.003,2.25)
      pulse(0,.197,.38,763,219,.6,.008,3.53)
      air(.004,.145,.78,1910,9370,.024,2.8)
      pulse(.033,.146,.19,3067,2054,.27,.006,3.21)
      break
    case 'comet':
      pulse(0,.265,.59,105,1320,.36,.002,3.24)
      pulse(.004,.21,.47,1240,203,.27,.012)
      air(.007,.325,1.2,292,5110,.031,3.8)
      pulse(.042,.32,.34,2988,1160,.44,.004,4.2)
      break
    case 'starburst':
      air(0,.142,2.16,719,11290,.0014)
      pulse(.004,.44,1.2,350,53,.46,.0021)
      air(.015,.519,.91,105,3974,.024,3.24)
      for(let i=0;i<6;i++)pulse(.053+i*.021,.384,.17,5154-random()*840,1191+890*random(),.48,.005)
      break
    case 'solar':
      air(0,.313,1.26,550,6821,.054,2.7)
      pulse(.017,.67,.75,485,93,.12,.057,3.49)
      pulse(0,.78,.37,1190,1053,.19,.016,4.62)
      pulse(.011,.8,.25,2113,2076,.11,.008,4.76)
      air(.116,.567,1.41,96,2979,.017,4.12)
      pulse(.122,.48,1.25,238,46,.28,.014,3.94)
      break
    case 'shot':
      pulse(0,tail*.43,.94,core*3.64,core*.61,.19,.001)
      pulse(.001,tail*.218,.47,flare,core*1.45,.54,.0007)
      pulse(.003,tail*.627,.26,core*1.18,core*.51,.05,.005)
      air(0,.04,1.85,1200,12040,.00037)
      air(.001,tail*.37,1.53,310,snap,.002)
      air(.01,tail*.92,1.37,95,snap*.36,.009)
      latch(delay,spring,.46)
      pulse(delay+.006,.093,.12,spring*.64,spring*.69,.38)
      if(profile===profiles.marksman){
        pulse(.017,.162,.176,2280,358,.12,.004)
        latch(.178,653,.31)
      }else if(profile===profiles.pistol)latch(.042,1584,.23)
      break
    case 'empty':
      latch(0,spring,.9)
      latch(.035,spring*.68,.48)
      break
    case 'reload':{
      const t=profile.reload
      air(t*.046,t*.206,.85,594,5490,.026,3.5)
      latch(t*.231,spring,.72)
      pulse(t*.257,.129,.45,430,121,.33)
      air(t*.303,t*.172,.76,884,3460,.023)
      latch(t*.447,spring*.78,.52)
      air(t*.531,t*.206,1.24,440,3200,.066,2.96)
      pulse(t*.728,.143,.97,360,111,.21)
      latch(t*.734,spring,1.01)
      air(t*.797,t*.132,.57,812,4150,.022)
      latch(t*.85,spring*.52,.66)
      latch(t*.918,spring*.97,.54)
      break
    }
    case 'draw':
      air(0,.197,.84,502,4570,.023,3.1)
      latch(.069,spring*.82,.54)
      latch(.136,spring,.82)
      break
    case 'hit':
    case 'kill':
      air(0,.063,1.03,1400,11400)
      pulse(.001,.048,.74,1600,839,.4)
      if(head){
        pulse(.005,.132,.64,3527,2357,.087)
        air(.015,.086,.68,2530,9500)
      }
      if(type==='kill'){
        pulse(.012,.195,.8,298,78,.26)
        pulse(.036,.179,.49,937,head?2384:1333,.15,.005)
        air(.028,.22,.57,510,4260,.011)
      }
      break
    case 'hurt':
      pulse(0,.247,.96,134,43,.47,.004)
      air(.001,.23,1.32,90,1950)
      air(.019,.19,.54,1800,6800,.003)
      break
    case 'step':
    case 'land':
    case 'jump':{
      const impact=type==='land',lift=type==='jump'
      const heel=impact?74:119+variant*9
      if(!lift)pulse(0,impact?.21:.148,.53,heel*1.45,heel*.73,.19,.003)
      air(0,impact?.22:.137,1.55,85,impact?982:1540,.002)
      air(.012+variant*.006,lift?.236:.107,.59,610,3610,lift?.027:.011)
      air(impact?.064:.038,.092,.78,155,915,.009)
      if(impact)latch(.065,615,.156)
      break
    }
    case 'link':
      air(0,.234,.83,1140,8210,.031,3.2)
      pulse(.012,.228,.42,217,1368,.76,.037,2.6)
      latch(.168,1350,.51)
      break
    case 'break':
      pulse(0,.257,.62,1530,109,.84)
      air(0,.311,1.03,440,6720)
      for(let k=0;k<4;k++)latch(.017+k*.034,1633-k*285,.41-k*.062)
      break
    case 'pulse':
      pulse(0,.135,.66,1581,916,.13,.004)
      air(0,.071,.41,1340,8140)
      break
    case 'buy':
      latch(0,1462,.76)
      pulse(.008,.126,.39,858,1857,.09,.003)
      break
    case 'click':
      latch(0,1224,.88)
      break
    case 'start':
      air(0,.27,.93,640,6270,.046,2.7)
      pulse(.004,.125,.51,126,1061,.45,.021,2.2)
      latch(.109,878,.69)
      pulse(.106,.25,.78,234,69,.21)
      break
    case 'win':
      air(0,.641,.97,770,7460,.112,3.36)
      pulse(0,.393,.47,327,1742,.31,.075,2.58)
      pulse(.105,.36,.84,181,64,.17)
      latch(.108,1535,.73)
      break
    case 'lose':
      air(0,.47,1.74,177,2360,.008)
      pulse(.001,.55,.65,412,46,.41,.028,3.8)
      pulse(.029,.491,.58,138,56,.23,.008,3.7)
      latch(.196,367,.34)
      break
  }
  const shot=type==='shot',length=count+(shot?Math.round(rate*.089):0)
  const buffer=context.createBuffer(shot?2:1,length,rate)
  let peak=.001
  for(let i=0;i<count;i++){
    samples[i]=Math.tanh(samples[i]*1.19)
    peak=Math.max(peak,Math.abs(samples[i]))
  }
  const gain=(shot?profile.level:levels[type])/peak
  for(let channel=0;channel<buffer.numberOfChannels;channel++){
    const data=buffer.getChannelData(channel)
    for(let i=0;i<count;i++)data[i]=samples[i]*gain
    if(shot){
      for(const [lag,amount] of [[.023+channel*.006,.16],[.051-channel*.006,-.112],[.071+channel*.011,.069]]){
        const offset=Math.round(rate*lag)
        let echo=0
        for(let i=0;i<count;i++){
          echo+=(samples[i]-echo)*.31
          data[i+offset]+=echo*amount*gain
        }
      }
    }
  }
  return buffer
}

export function createSound(){
  let context,bus,limiter,ceiling,paused=false,disposed=false,volume=.76,sleepTimer=0
  const voices=new Set(),buffers=new Map()
  let shotIndex=0,footIndex=0,lastShot=-1,lastEmpty=-1
  function cue(source,type,profile,critical,variant){
    const id=type+'/'+profile.spring+'/'+variant+'/'+critical
    if(!buffers.has(id))buffers.set(id,synth(source,type,profile,critical,variant))
    return buffers.get(id)
  }
  async function prepare(){
    if(disposed||!volume||typeof globalThis.AudioBuffer!=='function')return
    const source={createBuffer:(numberOfChannels,length,sampleRate)=>new AudioBuffer({numberOfChannels,length,sampleRate})}
    const common=['land','step','jump','hurt','hit','kill','start','buy']
    const queue=[]
    for(const type of common){
      for(let i=0;i<(type==='step'?4:1);i++)queue.push([type,profiles.rifle,false,i])
      if(type==='hit'||type==='kill')queue.push([type,profiles.rifle,true,0])
    }
    for(const profile of Object.values(profiles)){
      for(let i=0;i<3;i++)queue.push(['shot',profile,false,i])
      for(const type of ['reload','empty','draw'])queue.push([type,profile,false,0])
    }
    for(const args of queue){
      await new Promise(resolve=>setTimeout(resolve,6))
      if(disposed||!volume||context)return
      try{cue(source,...args)}catch{return}
    }
  }
  async function preparePower(id){
    if(disposed||!volume||typeof globalThis.AudioBuffer!=='function')return
    const source={createBuffer:(numberOfChannels,length,sampleRate)=>new AudioBuffer({numberOfChannels,length,sampleRate})}
    const cues=id==='GPT'?['prism']:id==='Claude'?['solar']:['comet','starburst']
    for(const type of cues){
      await new Promise(resolve=>setTimeout(resolve,4))
      if(disposed||!volume)return
      try{cue(source,type,profiles.rifle,false,0)}catch{return}
    }
  }
  function level(value){
    if(!bus)return
    const now=context.currentTime
    bus.gain.cancelScheduledValues(now)
    bus.gain.setTargetAtTime(value,now,.004)
  }
  function setVolume(v){
    volume=clamp(v,0,1)
    if(!paused)level(volume)
  }
  function resume(){
    if(disposed)return
    clearTimeout(sleepTimer)
    paused=false
    if(!context)return
    if(context.state!=='running')context.resume().catch(()=>{})
    level(volume)
  }
  function unlock(){
    if(disposed)return false
    if(!context){
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
      if(!Audio)return false
      try{
        context=new Audio({latencyHint:'interactive'})
        bus=context.createGain()
        bus.gain.value=volume
        limiter=context.createDynamicsCompressor()
        limiter.threshold.value=-8
        limiter.knee.value=9
        limiter.ratio.value=9
        limiter.attack.value=.002
        limiter.release.value=.103
        ceiling=context.createWaveShaper()
        ceiling.curve=Float32Array.from({length:2049},(_,i)=>{
          const x=i/1024-1
          return Math.abs(x)<=.68?x:Math.sign(x)*(.68+.273*Math.tanh((Math.abs(x)-.68)/.273))
        })
        limiter.connect(ceiling)
        ceiling.connect(bus)
        bus.connect(context.destination)
      }catch{
        context?.close().catch(()=>{})
        context=bus=limiter=ceiling=null
        return false
      }
    }
    resume()
    return true
  }
  function release(voice){
    voice.source.onended=null
    for(const node of voice.nodes)node.disconnect()
    voices.delete(voice)
  }
  function fade(voice,now){
    if(voice.ending)return
    voice.ending=true
    voice.gain.gain.setTargetAtTime(0,now,.002)
    voice.source.stop(now+.014)
  }
  function pause(){
    paused=true
    if(!context||disposed)return
    clearTimeout(sleepTimer)
    level(0)
    for(const voice of voices)fade(voice,context.currentTime)
    sleepTimer=setTimeout(()=>{
      if(paused&&context&&!disposed&&context.state==='running')context.suspend().catch(()=>{})
    },60)
  }
  function play(type,opts={}){
    if(!context||paused||disposed||!volume||!(type==='shot'||Object.hasOwn(levels,type)))return
    const {weapon,distance,pan,head}=opts||{}
    const shot=type==='shot',local=!(distance>0)
    const meters=clamp(distance,0,120),side=clamp(pan,-1,1)
    const now=context.currentTime
    if(type==='empty'&&local){
      if(now-lastEmpty<.21)return
      lastEmpty=now
    }
    const key=shot||type==='reload'||type==='draw'||type==='empty'?weapon:'rifle'
    const profile=Object.hasOwn(profiles,key)?profiles[key]:profiles.rifle
    const priority=(local?2:0)+(type==='step'||type==='pulse'?0:1)
    if(!local&&voices.size>=26)return
    if(voices.size>=32){
      if(voices.size>=40)return
      let drop
      for(const v of voices)if(!v.ending&&(!drop||v.priority<drop.priority))drop=v
      if(!drop||drop.priority>priority)return
      fade(drop,now)
    }
    if(local&&(type==='reload'||type==='draw'||shot)){
      for(const v of voices)if(v.local&&(v.type==='reload'||v.type==='draw'))fade(v,now)
    }
    const variant=shot?(shotIndex++%3):type==='step'?footIndex++%4:0
    const critical=!!head&&(type==='hit'||type==='kill')
    const source=context.createBufferSource(),gain=context.createGain()
    source.buffer=cue(context,type,profile,critical,variant)
    source.playbackRate.value=type==='reload'?1:1+(.5-Math.random())*(shot?.062:type==='step'?.129:.019)
    const rapid=local&&shot&&now-lastShot<.137
    if(local&&shot)lastShot=now
    const panGain=shot?1/(1+.71*Math.abs(side)):1
    gain.gain.value=panGain*(rapid?.8:1)/(1+meters*.153+meters*meters*.00063)
    const nodes=[source,gain]
    if(meters>4){
      const filter=context.createBiquadFilter()
      filter.type='lowpass'
      filter.frequency.value=14800/(1+.082*meters)
      filter.Q.value=-3
      nodes.push(filter)
    }
    if(side){
      const panner=context.createStereoPanner()
      panner.pan.value=side
      nodes.push(panner)
    }
    for(let i=1;i<nodes.length;i++)nodes[i-1].connect(nodes[i])
    nodes.at(-1).connect(limiter)
    const voice={source,gain,nodes,priority,type,local}
    voices.add(voice)
    source.onended=()=>release(voice)
    source.start(now+Math.min(.074,meters/343))
  }
  function dispose(){
    if(disposed)return
    disposed=true
    clearTimeout(sleepTimer)
    for(const voice of voices){
      voice.source.stop()
      release(voice)
    }
    buffers.clear()
    ceiling?.disconnect()
    limiter?.disconnect()
    bus?.disconnect()
    context?.close().catch(()=>{})
    context=bus=limiter=ceiling=null
  }
  return {prepare,preparePower,unlock,setVolume,play,pause,resume,dispose}
}

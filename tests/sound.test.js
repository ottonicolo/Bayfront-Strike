import test from 'node:test'
import assert from 'node:assert/strict'
import {createSound} from '../src/sound.js'

function install(t,fx=createSound()){
  let ctx
  const param=()=>({
    value:0,cancelScheduledValues(){},setTargetAtTime(v){this.value=v}
  })
  function node(props={}){
    return {connected:false,connect(to){this.connected=true;this.target=to},disconnect(){this.connected=false},...props}
  }
  class Graph{
    constructor(){
      ctx=this
      this.currentTime=0
      this.sources=[]
      this.buffers=[]
      this.state='suspended'
      this.destination=node()
    }
    async resume(){this.state='running'}
    async suspend(){this.state='suspended'}
    async close(){this.state='closed'}
    createBuffer(channels,size,rate){
      const data=Array.from({length:channels},()=>new Float32Array(size))
      const buffer={numberOfChannels:channels,data,rate,getChannelData(i){return data[i]}}
      this.buffers.push(buffer)
      return buffer
    }
    createBufferSource(){
      const source=node({
        playbackRate:param(),
        start(t){this.startTime=t},
        stop(t){this.stopTime=t??0},
        finish(){this.onended?.()}
      })
      this.sources.push(source)
      return source
    }
    createGain(){return node({gain:param()})}
    createBiquadFilter(){return node({frequency:param(),Q:param()})}
    createStereoPanner(){return node({pan:param()})}
    createWaveShaper(){return this.shaper=node()}
    createDynamicsCompressor(){
      return this.compressor=node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()})
    }
  }
  const saved=Object.getOwnPropertyDescriptor(globalThis,'AudioContext')
  Object.defineProperty(globalThis,'AudioContext',{value:Graph,configurable:true})
  t.after(()=>{
    fx.dispose()
    if(saved)Object.defineProperty(globalThis,'AudioContext',saved)
    else delete globalThis.AudioContext
  })
  fx.play('shot')
  assert.equal(ctx,undefined)
  assert.equal(fx.unlock(),true)
  assert.equal(ctx.state,'running')
  return {ctx,fx}
}

test('Every cue has a bounded finite envelope with a silent release',t=>{
  const {ctx,fx}=install(t)
  const effects=['shot','empty','reload','draw','hit','hurt','kill','step','jump','land','link','break','pulse','start','buy','win','lose','click','prism','comet','starburst','solar']
  const profiles=new Set()
  for(const type of effects){
    const list=effects.indexOf(type)<4?['rifle','smg','marksman','pistol']:['rifle']
    for(const weapon of list){
      ctx.currentTime+=2.5
      const previous=ctx.sources.length
      fx.play(type,{weapon})
      assert.equal(ctx.sources.length,previous+1,type)
      const source=ctx.sources.at(-1)
      const {data,rate}=source.buffer
      if(type==='shot'){
        profiles.add(data[0].length)
        assert.equal(data.length,2)
        assert.notDeepEqual(data[0],data[1])
      }
      for(const samples of data){
        if(type==='reload'){
          const end={rifle:1.975,smg:1.55,marksman:2.29,pistol:1.275}[weapon]
          assert.ok(samples.length>rate*end*.91&&samples.length<rate*end)
        }else assert.ok(samples.length<rate*1.4)
        assert.ok(samples.every(v=>Number.isFinite(v)&&Math.abs(v)<.91))
        assert.ok(samples.some(v=>Math.abs(v)>.05))
        assert.equal(Math.abs(samples[0]),0)
        assert.ok(Math.abs(samples.at(-1))<.00001)
      }
      source.finish()
      assert.equal(source.connected,false)
      if(type==='hit'||type==='kill'){
        fx.play(type,{head:true})
        const special=ctx.sources.at(-1)
        assert.notDeepEqual(special.buffer.data,data)
        special.finish()
      }
    }
  }
  assert.equal(profiles.size,4)
})

test('Range attenuates, delays and filters sound, with signed stereo position',t=>{
  const {ctx,fx}=install(t)
  fx.play('shot')
  fx.play('shot')
  fx.play('shot',{distance:10,pan:-.78})
  fx.play('shot',{distance:45,pan:9})
  const [near,burst,left,right]=ctx.sources
  assert.equal(near.startTime,0)
  assert.ok(left.startTime>0&&right.startTime>left.startTime)
  assert.ok(near.target.gain.value>burst.target.gain.value)
  assert.ok(burst.target.gain.value>left.target.gain.value&&left.target.gain.value>right.target.gain.value)
  assert.equal(left.target.target.type,'lowpass')
  assert.ok(left.target.target.frequency.value>right.target.target.frequency.value)
  assert.equal(left.target.target.target.pan.value,-.78)
  assert.equal(right.target.target.target.pan.value,1)
  assert.equal(near.buffer,right.buffer)
  assert.ok(ctx.shaper.curve.every(x=>Math.abs(x)<.91))
  assert.equal(ctx.shaper.curve[1024],0)
  left.finish()
  assert.equal(left.target.target.target.connected,false)
})

test('Local firing interrupts reload, remote bursts leave room for local feedback',t=>{
  const {ctx,fx}=install(t)
  fx.play('reload')
  fx.play('shot',{distance:3})
  assert.equal(ctx.sources[0].stopTime,undefined)
  fx.play('shot')
  assert.ok(ctx.sources[0].stopTime>0)
  for(let i=0;i<150;i++)fx.play('shot',{distance:6})
  const n=ctx.sources.length
  assert.ok(n<=26)
  fx.play('kill',{head:true})
  assert.equal(ctx.sources.length,n+1)
  for(let i=0;i<150;i++)fx.play('shot')
  assert.ok(ctx.sources.length<=40)
  for(const source of ctx.sources)source.finish()
  assert.ok(ctx.sources.every(source=>!source.connected))
  fx.play('step')
  assert.ok(ctx.sources.at(-1).connected)
})

test('Mute, pause, resume and permanent disposal control the entire graph',t=>{
  const {ctx,fx}=install(t)
  fx.setVolume(-.25)
  fx.play('hit')
  fx.play('unknown')
  assert.equal(ctx.sources.length,0)
  fx.setVolume(2)
  assert.equal(ctx.shaper.target.gain.value,1)
  fx.play('win')
  fx.pause()
  fx.play('lose')
  assert.equal(ctx.sources.length,1)
  assert.ok(ctx.sources[0].stopTime>0)
  fx.resume()
  fx.play('step')
  assert.equal(ctx.sources.length,2)
  fx.dispose()
  fx.dispose()
  fx.resume()
  assert.equal(fx.unlock(),false)
  assert.equal(ctx.state,'closed')
  assert.equal(ctx.shaper.connected,false)
  assert.equal(ctx.compressor.connected,false)
  assert.ok(ctx.sources.every(source=>!source.connected))
})

test('Dry fire does not chatter when the trigger is held',t=>{
  const {ctx,fx}=install(t)
  for(let i=0;i<120;i++){
    ctx.currentTime=i/120
    fx.play('empty')
  }
  assert.equal(ctx.sources.length,5)
})
test('Loading prepares reusable firefight sounds without opening an audio device',async t=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,'AudioBuffer')
  const prepared=new Set()
  class Buffer{
    constructor({numberOfChannels,length}){
      this.numberOfChannels=numberOfChannels
      this.channels=Array.from({length:numberOfChannels},()=>new Float32Array(length))
      prepared.add(this)
    }
    getChannelData(i){return this.channels[i]}
  }
  Object.defineProperty(globalThis,'AudioBuffer',{value:Buffer,configurable:true})
  t.after(()=>{
    if(before)Object.defineProperty(globalThis,'AudioBuffer',before)
    else delete globalThis.AudioBuffer
  })
  const fx=createSound()
  await fx.prepare()
  const count=prepared.size
  assert.ok(count>=30)
  await fx.prepare()
  assert.equal(prepared.size,count)
  const {ctx}=install(t,fx)
  for(const weapon of ['rifle','marksman','smg','pistol']){
    for(let n=0;n<3;n++)fx.play('shot',{weapon})
    fx.play('reload',{weapon})
  }
  assert.equal(ctx.sources.length,16)
  assert.ok(ctx.sources.every(s=>prepared.has(s.buffer)))
})

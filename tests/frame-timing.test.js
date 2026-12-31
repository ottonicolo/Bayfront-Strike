import test from 'node:test'
import assert from 'node:assert/strict'
import {frameTiming} from '../src/frame-timing.js'

function run(mode='auto'){
  const stats={},sizes=[]
  const clock=frameTiming(stats,()=>sizes.push(clock.quality(mode)))
  clock.quality(mode)
  function samples(n,...pattern){
    for(let i=0;i<n;i++)clock.measure(pattern[i%pattern.length])
  }
  return {clock,stats,sizes,samples}
}

test('A steady 60, 75, 90, 120 or 144 Hz display keeps the original resolution',()=>{
  for(const hz of [60,75,90,120,144]){
    const {samples,sizes,stats}=run()
    samples(hz*14,1/hz)
    assert.equal(stats.fps,hz)
    assert.deepEqual(sizes,[])
  }
})

test('Adaptive resolution responds to sustained missed refreshes on high refresh displays',()=>{
  for(const hz of [90,120]){
    const {samples,sizes}=run()
    samples(hz*4,1/hz)
    samples(hz*2,1/hz,2/hz)
    assert.deepEqual(sizes,[.89])
    samples(hz*11,1/hz)
    assert.deepEqual(sizes.map(n=>Math.round(1000*n)),[890,945,1000])
  }
})

test('An isolated slow frame and invalid measurements leave a stable display alone',()=>{
  const {clock,samples,sizes,stats}=run()
  samples(250,1/60)
  for(const dt of [0,-1,NaN,Infinity,.55])clock.measure(dt)
  samples(320,1/60)
  assert.equal(stats.fps,60)
  assert.deepEqual(sizes,[])
})

test('Low frame rates stay measurable and resolution has a floor with a cooldown',()=>{
  const {clock,samples,sizes,stats}=run()
  samples(7,.36)
  assert.equal(stats.fps,3)
  samples(2,.36)
  assert.deepEqual(sizes,[.89])
  samples(95,.36)
  assert.equal(sizes.length,3)
  assert.equal(sizes.at(-1),.69)
  assert.equal(clock.quality('ultra'),1)
  assert.equal(clock.quality('auto'),1)
})

test('Manual resolution stays put when the refresh rate changes or gameplay resumes',()=>{
  for(const mode of ['ultra','performance']){
    const {clock,samples,sizes}=run(mode)
    samples(480,1/120)
    samples(450,1/45)
    clock.reset()
    samples(320,1/20)
    assert.deepEqual(sizes,[])
  }
})
test('A short quiet spell during a slow scene does not reallocate the drawing buffer',()=>{
  const {samples,sizes}=run()
  samples(128,1/40)
  assert.deepEqual(sizes,[.89])
  for(let i=0;i<6;i++){
    samples(54,1/60)
    samples(47,1/50)
  }
  assert.deepEqual(sizes,[.89])
  samples(210,1/60)
  assert.equal(sizes.length,2)
})

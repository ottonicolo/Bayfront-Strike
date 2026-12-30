import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Motion} from '../src/motion.js'
test('jump, fly, descend, cancel, fall',()=>{
  const m=new Motion()
  m.grounded=true
  m.press('Space',0)
  assert(m.vy>0&&!m.flying)
  m.press('Space',100)
  assert(!m.flying)
  m.lift('Space')
  m.press('Space',230)
  m.update(.016,0)
  assert(m.flying&&m.vy>0)
  m.lift('Space')
  m.press('ShiftLeft',240)
  for(let i=0;i<10;i++)m.update(.016,0)
  assert(m.vy<0)
  m.press('Space',500);m.lift('Space');m.press('Space',640)
  m.update(.016,0)
  assert(!m.flying&&m.vy<0)
})
test('no accidental double tap and diagonal boost',()=>{
  const m=new Motion()
  m.press('Space',0);m.lift('Space');m.press('Space',305)
  assert(!m.flying)
  m.release()
  m.press('KeyW',1000);m.press('KeyD',1001)
  for(let i=0;i<90;i++)m.update(.016,0)
  assert(Math.hypot(m.vx,m.vz)<=4.321&&m.vx>0&&m.vz<0)
})

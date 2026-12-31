import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {looks,previewLook} from '../src/wardrobe.js'

const path=name=>new URL('../'+name,import.meta.url)
const read=name=>readFileSync(path(name),'utf8')

for(const locale of ['en','zh-Hans','zh-Hant']){
  test('The '+locale+' guide opens all 128 looks in display order and in the selected language',()=>{
    const suffix=locale==='en'?'':'.'+locale
    const guide='docs/outfits'+suffix+'.md'
    assert.ok(read('README'+suffix+'.md').includes(']('+guide+')'))
    const cards=Array.from(read(guide).matchAll(/\[\*\*(\d{3})\*\*\]\(([^)]+)\)/g))
    assert.equal(cards.length,looks.length)
    for(const [i,[,id,url]] of cards.entries()){
      const link=new URL(url)
      assert.equal(link.origin+link.pathname,'https://ottonicolo.github.io/PolyU-Battleground/')
      assert.equal(Number(id),i+1)
      assert.equal(link.searchParams.get('outfit'),id)
      assert.equal(previewLook(id),looks[i])
      assert.equal(link.searchParams.get('lang')??'en',locale)
    }
    const rows=Array.from(read(guide).matchAll(/\]\(outfits\/(\d{3})-(front|back)\.webp\)/g))
    assert.equal(rows.length,looks.length/4)
    for(const [i,[,id,side]] of rows.entries()){
      assert.equal(Number(id),8*Math.floor(i/2)+1)
      assert.equal(side,i%2?'back':'front')
    }
  })
}

test('Every group has two full-width views and the store preview animates',async()=>{
  const assets=['docs/readme/store.webp']
  for(let i=0;i<looks.length;i+=8)for(const side of ['front','back']){
    assets.push('docs/outfits/'+String(i+1).padStart(3,'0')+'-'+side+'.webp')
  }
  for(const [i,file] of assets.entries()){
    const meta=await sharp(readFileSync(path(file)),{animated:true}).metadata()
    assert.equal(meta.format,'webp')
    assert.ok(!meta.exif&&!meta.xmp)
    if(i){
      assert.ok(meta.width>=1920&&meta.height>=576)
      assert.equal(meta.width*3,meta.height*10)
    }else{
      assert.ok(meta.pages>1&&meta.delay.every(d=>d>0))
    }
  }
})

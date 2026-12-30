import argparse
import json
import subprocess
import sys

from playwright.sync_api import sync_playwright

from player import local_site, root

scene = """
import {Scene, PerspectiveCamera, WebGLRenderer} from 'three'
import {daylight} from './daylight.js'
import {prepareMaps} from './maps.js'

window.checkSky=async()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(72,1.6,.065,2200)
  const r=new WebGLRenderer({canvas:document.getElementById('world'),antialias:true})
  r.setSize(1440,900,false)
  await prepareMaps(null,['sky','cirrus'])
  daylight(scene,r,false)
  r.shadowMap.enabled=false
  const gl=r.getContext(),w=1140,h=202
  const pixels=new Uint8Array(4*w*h),changes=new Float32Array(w)
  camera.position.y=68
  const result=[]
  for(const pitch of [.27,.51,.79]){
    for(const turn of [-.48,-.221,-.0945,-.011,.003,.061,.24,.33]){
      camera.rotation.set(pitch,Math.PI/2+turn,0,'YXZ')
      r.render(scene,camera)
      gl.readPixels(150,900-24-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      changes.fill(0)
      let sky=0
      for(let y=0;y<h;y++){
        for(let x=1,i=(y*w+1)*4;x<w;x++,i+=4){
          for(let k=0;k<3;k++)changes[x]+=Math.abs(pixels[i+k]-pixels[i+k-4])
          sky+=pixels[i+2]-pixels[i]
        }
      }
      if(sky/(w*h)<10||gl.getError())throw Error('Sky did not render')
      result.push(Math.max(...changes)/(h*3))
    }
  }
  r.dispose()
  return {views:result.length,peakColumnChange:Math.max(...result)}
}
"""


def verify(browsers):
    bundle = subprocess.check_output(['../node_modules/.bin/esbuild', '--loader=js', '--bundle', '--minify',
                                      '--format=esm', '--log-level=error'], cwd=root/'src', input=scene.encode())
    with local_site(bundle) as url, sync_playwright() as driver:
        for engine in browsers:
            if engine == 'webkit':
                browser = driver.webkit.launch(headless=True)
            else:
                flags = ['--mute-audio', '--disable-background-networking']
                if sys.platform == 'darwin':
                    flags.append('--use-angle=metal')
                browser = driver.chromium.launch(channel=None if engine == 'chromium' else engine,
                                                args=flags, headless=True)
            try:
                page = browser.new_page(viewport={'width': 1440, 'height': 900}, service_workers='block')
                page.goto(url)
                result = page.evaluate('checkSky()')
                print(engine, 'sky', json.dumps(result), flush=True)
                if result['views'] != 24 or result['peakColumnChange'] > 5:
                    raise AssertionError('Visible sky seam')
            finally:
                browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--browsers', nargs='+', default=['chrome'],
                        choices=['chrome', 'msedge', 'webkit', 'chromium'])
    verify(parser.parse_args().browsers)

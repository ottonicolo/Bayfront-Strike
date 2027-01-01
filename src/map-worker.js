import {paintPreparedAtlas} from './map-art.js'

self.onmessage=({data:{arena,texture,paths,edges}})=>{
  const surface=new OffscreenCanvas(1,1)
  paintPreparedAtlas(surface,arena,texture,paths,edges)
  texture?.close()
  const image=surface.transferToImageBitmap()
  self.postMessage(image,[image])
}

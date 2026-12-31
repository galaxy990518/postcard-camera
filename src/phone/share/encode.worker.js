import { encodeGif } from './gif.js'

function chunk(tag,data) {
  const bytes=new Uint8Array(data.length+12), view=new DataView(bytes.buffer)
  view.setUint32(0,data.length)
  bytes.set(new TextEncoder().encode(tag),4)
  bytes.set(data,8)
  let crc=-1
  for(let i=4;i<bytes.length-4;i++) {
    crc^=bytes[i]
    for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  view.setUint32(bytes.length-4,~crc)
  return bytes
}

async function png(rgba,w,h) {
  const header=new Uint8Array(13), view=new DataView(header.buffer)
  view.setUint32(0,w);view.setUint32(4,h)
  header.set([8,6],8)
  // 每行對左鄰做差分，保留 RGBA。只把 zlib 壓縮交給瀏覽器。
  const stride=w*4, rows=new Uint8Array((stride+1)*h)
  for(let y=0;y<h;y++) {
    const start=y*stride, dest=start+y
    rows[dest]=1
    for(let j=0;j<stride;j++)rows[dest+1+j]=rgba[start+j]-(j<4?0:rgba[start+j-4])
  }
  const zip=new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'))
  const compressed=new Uint8Array(await new Response(zip).arrayBuffer())
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
    chunk('IDAT',compressed),chunk('IEND',new Uint8Array())],{type:'image/png'})
}

// 背景、框線和字都不會動。只保存每列相對首幀有變化的區段，
// 取色與 LZW 兩個階段各自重播到同一張緩衝區，避免保留 36 張 RGBA。
const frames=[]
let base,scratch
function keep(frame,w,h){
  if(!base){
    base=new Uint32Array(frame.buffer)
    frames.push(()=>frame)
    return
  }
  scratch??=new Uint32Array(base.length)
  const pixels=new Uint32Array(frame.buffer)
  const spans=new Uint16Array(2*h)
  let n=0
  for(let y=0;y<h;y++){
    const row=y*w
    let l=0,r=w
    while(l<r && pixels[row+l]===base[row+l])l++
    while(r>l && pixels[row+r-1]===base[row+r-1])r--
    spans[y*2]=l
    spans[y*2+1]=r-l
    if(l<r)scratch.set(pixels.subarray(row+l,row+r),n)
    n+=r-l
  }
  frames.push(reader(scratch.slice(0,n),spans,w))
}
// 閉包只持有差分資料，讓收到的整張 ArrayBuffer 在訊息處理後就能釋放。
function reader(patch,spans,w){
  return ()=>{
    scratch.set(base)
    let at=0
    for(let y=0;y<spans.length/2;y++){
      const len=spans[y*2+1]
      if(len)scratch.set(patch.subarray(at,at+len),y*w+spans[y*2])
      at+=len
    }
    return new Uint8Array(scratch.buffer)
  }
}
self.onmessageerror=()=>self.postMessage({error:'無法讀取影格資料'})
self.onmessage=async ({data})=>{
  const {w,h,seconds,transparent}=data
  try {
    if(data.frame){keep(data.frame,w,h);return}
    if(seconds) {
      const bytes=encodeGif(frames,w,h,seconds,transparent,progress=>self.postMessage({progress}))
      self.postMessage({result:new Blob([bytes],{type:'image/gif'})})
    } else self.postMessage({result:await png(frames[0](),w,h)})
  } catch(e){ self.postMessage({error:e.message}) }
}

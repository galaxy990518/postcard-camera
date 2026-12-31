import { card } from './card.js'
import { movie } from './mp4.js'
import { recorder } from './recorder.js'

const frames=72,fps=30,width=720
const time=i=>Math.round(i*1000000/fps)
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const probes=new Map()

async function choose(height) {
  const bitrate=height>width?6500000:4800000
  if(globalThis.VideoEncoder?.isConfigSupported && globalThis.VideoFrame) {
    for(const codec of ['avc1.42E01F','avc1.4D001F','avc1.64001F']){
      const config={codec,width,height,bitrate,framerate:fps,latencyMode:'realtime',avc:{format:'avc'}}
      try {
        if((await VideoEncoder.isConfigSupported(config)).supported)return {config}
      } catch { /* 部分平台會對不認得的 profile 擲錯 */ }
    }
  }
  if(globalThis.MediaRecorder?.isTypeSupported && globalThis.HTMLCanvasElement?.prototype.captureStream){
    for(const mimeType of ['video/mp4;codecs=avc1.42E01F','video/mp4;codecs=avc1','video/mp4']){
      if(MediaRecorder.isTypeSupported(mimeType))return {mimeType,videoBitsPerSecond:bitrate}
    }
  }
  return null
}
function probe(height) {
  if(!probes.has(height))probes.set(height,choose(height))
  return probes.get(height)
}
export async function canVideo() {
  return !!(await probe(1280) || await probe(720))
}

// 明確提供 limited-range BT.709 平面，避免平台把 canvas 當成 BT.601 或在 SPS 寫 sRGB。
// 每 2×2 像素共用一組色差。每輪重用同一個暫存區，VideoFrame 會複製輸入。
function i420(src,dst,size,w) {
  let u=size,v=size+size/4
  for(let row=0;row<size;row+=w*2)for(let x=0;x<w;x+=2) {
    let r=0,g=0,b=0
    for(let k=0;k<4;k++) {
      const p=row+x+(k&1)+(k>=2?w:0),j=p*4
      const a=src[j],c=src[j+1],d=src[j+2]
      dst[p]=16+((2991*a+10064*c+1016*d+8192)>>14)
      r+=a;g+=c;b+=d
    }
    dst[u++]=128+((-1649*r-5547*g+7196*b+32768)>>16)
    dst[v++]=128+((7196*r-6536*g-660*b+32768)>>16)
  }
}
const colorSpace={primaries:'bt709',transfer:'bt709',matrix:'bt709',fullRange:false}

function webCodecs(config) {
  const {width:w,height:h}=config,buffer=new Uint8Array(w*h*1.5)
  const samples=[]
  let avcC,error
  const encoder=new VideoEncoder({
    error:e=>{error=e},
    output(chunk,metadata) {
      if(metadata.decoderConfig?.description)avcC=new Uint8Array(metadata.decoderConfig.description)
      const data=new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      samples.push({key:chunk.type==='key',data,timestamp:chunk.timestamp})
    },
  })
  const close=()=>{if(encoder.state!=='closed')encoder.close()}
  try {encoder.configure(config)} catch(e){close();throw e}
  return {
    close,
    async push(layers,i,check) {
      // 限制等待編碼的影格數，讓手機在背壓下仍能更新預覽和取消。
      const start=performance.now()
      while(encoder.encodeQueueSize>=2){
        await wait(5)
        check()
        if(performance.now()-start>10000)throw new Error('影片編碼逾時')
      }
      if(error)throw error
      i420(layers.pixels(),buffer,w*h,w)
      const frame=new VideoFrame(buffer,{format:'I420',codedWidth:w,codedHeight:h,colorSpace,
        timestamp:time(i),duration:time(i+1)-time(i)})
      try {encoder.encode(frame,{keyFrame:i===0})} finally {frame.close()}
      await wait(0)
    },
    async finish(){
      if(error)throw error
      await encoder.flush()
      if(error)throw error
      if(samples.length!==frames || samples.some((s,i)=>Math.abs(s.timestamp-time(i))>2))
        throw new Error('H.264 影格不完整或順序不符')
      return movie(w,h,avcC,samples)
    },
  }
}

export async function makeVideo(draw,{size='square',background='a',caption='',onFrame,onProgress,signal}={}) {
  const height=size==='story'?1280:width
  let layers,writer,timer,abort
  function check(){
    if(signal?.aborted)throw signal.reason??new DOMException('已取消','AbortError')
  }
  async function run(){
    check()
    const mode=await probe(height)
    check()
    if(!mode)throw new Error('此瀏覽器不支援 H.264 MP4 影片匯出')
    layers=card(width,height,background,caption)
    onProgress?.(0)
    for(let i=0;i<frames;i++){
      check()
      const source=await draw(i/frames,width,height)
      check()
      const canvas=layers.compose(source,true)
      onFrame?.(canvas,i,frames)
      check()
      if(!writer)writer=mode.config?webCodecs(mode.config):recorder(canvas,mode,fps)
      await writer.push(layers,i,check)
      check()
      onProgress?.(.97*(i+1)/frames)
    }
    check()
    const blob=await Promise.race([writer.finish(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('影片編碼逾時')),15000)
    })])
    check()
    onProgress?.(1)
    return blob
  }
  try {
    const cancelled=new Promise((_,reject)=>{
      abort=()=>reject(signal.reason??new DOMException('已取消','AbortError'))
      signal?.addEventListener('abort',abort,{once:true})
    })
    return await Promise.race([run(),cancelled])
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort',abort)
    writer?.close()
    layers?.dispose()
  }
}

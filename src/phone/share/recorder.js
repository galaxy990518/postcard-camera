import { movie } from './mp4.js'

// 僅讀取下方單軌 canvas 錄影器的 AVC 資料。一般 MP4 從 stsz、分段 MP4
// 從 trun 取樣本長度，忽略手機繪圖耗時造成的不均勻時間戳。
function unpack(bytes,w,h) {
  const view=new DataView(bytes.buffer)
  const read=i=>view.getUint32(i)
  const sizes=[],media=[],samples=[]
  let avcC,color,defaultSize=0
  const invalid=()=>{throw new Error('錄影器沒有輸出完整的 H.264 影片')}
  function scan(start,end) {
    for(let p=start;p<end;){
      const name=String.fromCharCode(...bytes.subarray(p+4,p+8))
      const extended=read(p)===1
      const next=p+((extended?read(p+12):read(p))||end-p)
      const a=p+(extended?16:8)
      if(next<a || next>end)invalid()
      if(['moov','trak','mdia','minf','stbl','moof','traf'].includes(name))scan(a,next)
      else if(name==='stsd')scan(a+8,next)
      else if(name==='avc1')scan(a+78,next)
      else if(name==='avcC')avcC=bytes.subarray(a,next)
      else if(name==='colr')color=bytes.subarray(a,next)
      else if(name==='mdat')media.push(bytes.subarray(a,next))
      else if(name==='stsz'){
        const size=read(a+4),count=read(a+8)
        if(count>150)invalid()
        for(let i=0;i<count;i++)sizes.push(size || read(a+12+i*4))
      } else if(name==='tfhd'){
        const flags=read(a)
        const pos=a+8+(flags&1?8:0)+(flags&2?4:0)+(flags&8?4:0)
        defaultSize=flags&16?read(pos):0
      } else if(name==='trun'){
        const flags=read(a),count=read(a+4)
        if(count>150)invalid()
        let pos=a+8+(flags&1?4:0)+(flags&4?4:0)
        for(let i=0;i<count;i++){
          if(flags&256)pos+=4
          sizes.push(flags&512?read(pos):defaultSize)
          if(flags&512)pos+=4
          if(flags&1024)pos+=4
          if(flags&2048){
            if(read(pos)!==0)invalid()
            pos+=4
          }
        }
      }
      p=next
    }
  }
  scan(0,bytes.length)
  if(!avcC || sizes.length<72 || sizes.length>78)invalid()
  const prefix=(avcC[4]&3)+1
  for(const block of media)for(let p=0;p<block.length;){
    const size=sizes[samples.length]
    if(!size || p+size>block.length)invalid()
    const data=block.subarray(p,p+size)
    let key=false
    for(let j=0;j<size;){
      let length=0
      for(let k=0;k<prefix;k++)length=length*256+data[j++]
      if(!length || j+length>size)invalid()
      if((data[j]&31)===5)key=true
      j+=length
    }
    samples.push({data,key})
    p+=size
  }
  if(samples.length!==sizes.length)invalid()
  return movie(w,h,avcC,samples.slice(0,72),color)
}

export function recorder(canvas,options,fps) {
  const manual=globalThis.CanvasCaptureMediaStreamTrack?.prototype.requestFrame
  const stream=canvas.captureStream(manual?0:fps)
  const track=stream.getVideoTracks()[0],parts=[]
  let rec,error
  function close(){
    try {if(rec?.state==='recording')rec.stop()}
    finally {stream.getTracks().forEach(t=>t.stop())}
  }
  const stopped=new Promise(resolve=>{
    try {
      rec=new MediaRecorder(stream,options)
      rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
      rec.onstop=resolve
      rec.onerror=e=>{error=e.error||new Error('MP4 錄影失敗');resolve()}
      rec.start()
    }catch(e){error=e;resolve()}
  })
  if(error){close();throw error}
  async function capture(refresh,ms){
    if(error)throw error
    if(rec.state!=='recording')throw new Error('錄影已停止')
    if(refresh)canvas.getContext('2d').drawImage(canvas,0,0,1,1,0,0,1,1)
    track.requestFrame?.()
    await new Promise(resolve=>requestAnimationFrame(resolve))
    await new Promise(resolve=>setTimeout(resolve,ms))
  }
  return {
    close,
    push(layers,i){return capture(!i,i?Math.ceil(1000/fps):120)},
    async finish(){
      // 即時錄影偶爾會漏格。多保留四格闔上的尾畫面，封裝時只取前 72 格。
      for(let i=0;i<4;i++)await capture(true,50)
      if(error)throw error
      rec.stop()
      await stopped
      if(error)throw error
      const data=new Blob(parts)
      if(!data.size || data.size>3000000)throw new Error('MP4 錄影為空或超過大小限制')
      return unpack(new Uint8Array(await data.arrayBuffer()),canvas.width,canvas.height)
    },
  }
}

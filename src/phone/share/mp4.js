// 單軌 AVC。每輪從 IDR 開始，沒有音軌或 B 幀，顯示與解碼順序相同。
const text=s=>new TextEncoder().encode(s)
const u16=n=>Uint8Array.of(n>>8,n)
const u32=n=>Uint8Array.of(n>>>24,n>>>16,n>>>8,n)
const zeros=n=>new Uint8Array(n)
function join(...parts) {
  const result=zeros(parts.reduce((n,p)=>n+p.length,0))
  let at=0
  for(const p of parts){result.set(p,at);at+=p.length}
  return result
}
function box(name,...parts) {
  const length=8+parts.reduce((n,p)=>n+p.length,0)
  return join(u32(length),text(name),...parts)
}
const full=(name,...parts)=>box(name,u32(0),...parts)
const matrix=join(...[65536,0,0,0,65536,0,0,0,1<<30].map(u32))

export function movie(width,height,avcC,loop,color) {
  if(!loop[0]?.key || avcC?.[0]!==1 || avcC.length<7)throw new Error('影片缺少 H.264 起始影格或解碼設定')
  if(loop.length!==72)throw new Error('影片影格數不符')
  const samples=loop.concat(loop)
  const keys=[],sizes=[]
  let bytes=0
  for(const [i,s] of samples.entries()){
    if(s.key)keys.push(u32(i+1))
    sizes.push(u32(s.data.length))
    bytes+=s.data.length
  }
  const ftyp=box('ftyp',text('isom'),u32(512),text('isomiso2avc1mp41'))
  const scale=30000,duration=144000
  const time=join(zeros(8),u32(scale),u32(duration))
  const mvhd=full('mvhd',time,u32(65536),u16(256),zeros(10),matrix,zeros(24),u32(2))
  const tkhd=box('tkhd',u32(7),zeros(8),u32(1),u32(0),u32(duration),zeros(16),matrix,u32(width<<16),u32(height<<16))
  const mdhd=full('mdhd',time,u16(0x55c4),u16(0)) // und
  const hdlr=full('hdlr',u32(0),text('vide'),zeros(12),text('VideoHandler\0'))
  const vmhd=box('vmhd',u32(1),zeros(8))
  const dinf=box('dinf',full('dref',u32(1),box('url ',u32(1))))
  // 自行轉成 I420 的影格用 BT.709，原生錄影則沿用錄影器實際使用的色域與範圍。
  const colr=color??join(text('nclx'),u16(1),u16(1),u16(1),Uint8Array.of(0))
  const avc1=box('avc1',zeros(6),u16(1),zeros(16),u16(width),u16(height),
    u32(72<<16),u32(72<<16),u32(0),u16(1),zeros(32),u16(24),u16(65535),
    box('avcC',avcC),box('pasp',u32(1),u32(1)),box('colr',colr))
  const stsd=full('stsd',u32(1),avc1)
  const stts=full('stts',u32(1),u32(samples.length),u32(scale/30))
  const stss=full('stss',u32(keys.length),...keys)
  const stsc=full('stsc',u32(1),u32(1),u32(loop.length),u32(1))
  const stsz=full('stsz',u32(0),u32(samples.length),...sizes)
  function header(offset) {
    const stco=full('stco',u32(2),u32(offset),u32(offset+bytes/2))
    const stbl=box('stbl',stsd,stts,stss,stsc,stsz,stco)
    const minf=box('minf',vmhd,dinf,stbl)
    return box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,minf)))
  }
  const offset=ftyp.length+header(0).length+8
  if(offset+bytes>6000000)throw new Error('影片超過 6 MB')
  return new Blob([ftyp,header(offset),u32(bytes+8),text('mdat'),...samples.map(s=>s.data)],{type:'video/mp4'})
}

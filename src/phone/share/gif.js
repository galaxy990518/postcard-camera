// GIF89a。全片只建一張色表，0 保留給透明或與前一幀相同的像素。
function palette(frames,count) {
  const freq=new Uint32Array(32768), r=new Uint32Array(32768), g=r.slice(), b=r.slice()
  const bins=[]
  for(let f=0;f<frames.length;f++) {
    const a=frames[f]()
    for(let i=(f%7)*4;i<a.length;i+=28) {
      if(a[i+3]<128)continue
      const k=(a[i]>>3)*1024+(a[i+1]>>3)*32+(a[i+2]>>3)
      if(!freq[k]++)bins.push(k)
      r[k]+=a[i]; g[k]+=a[i+1]; b[k]+=a[i+2]
    }
  }
  const weight=new Float32Array(32768)
  for(const k of bins)weight[k]=Math.sqrt(freq[k])
  function box(keys) {
    const lo=[32,32,32],hi=[0,0,0]
    let sum=0
    for(const k of keys){
      sum+=weight[k]
      for(let j=0;j<3;j++) {
        const v=k>>(j*5)&31
        if(v<lo[j])lo[j]=v
        if(v>hi[j])hi[j]=v
      }
    }
    const ranges=hi.map((v,i)=>(v-lo[i])*(i===1?1.16:1))
    const range=Math.max(...ranges)
    return {keys,axis:ranges.indexOf(range)*5,score:range*range*sum,sum}
  }
  const boxes=bins.length?[box(bins)]:[]
  while(boxes.length<count && boxes.length<bins.length) {
    let best=0
    for(let i=1;i<boxes.length;i++)if(boxes[i].score>boxes[best].score)best=i
    const {keys,axis,sum}=boxes[best]
    keys.sort((a,b)=>(a>>axis&31)-(b>>axis&31))
    let half=0,mid=0
    while(half<sum*.5 && mid<keys.length-1)half+=weight[keys[mid++]]
    boxes[best]=box(keys.slice(0,mid))
    boxes.push(box(keys.slice(mid)))
  }
  const colors=new Uint8Array(768)
  boxes.forEach(({keys},i)=>{
    let n=0,x=0,y=0,z=0
    for(const k of keys){n+=freq[k]; x+=r[k]; y+=g[k]; z+=b[k]}
    colors.set([Math.round(x/n),Math.round(y/n),Math.round(z/n)],(i+1)*3)
  })
  // 六位元查表按需建立，留下足夠的灰階細節給銀色機身。
  const table=new Uint8Array(64**3)
  function nearest(k) {
    const x=(k>>12)*4+2,y=(k>>6&63)*4+2,z=(k&63)*4+2
    let dist=Infinity,index=1
    for(let i=3;i<=boxes.length*3;i+=3) {
      const dr=x-colors[i],dg=y-colors[i+1],db=z-colors[i+2]
      const d=dr*dr+1.25*dg*dg+db*db
      if(d<dist){dist=d;index=i/3}
    }
    return table[k]=index
  }
  return {colors,table,nearest}
}

const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
function indexed(a,w,h,pal,noise,block) {
  const out=new Uint8Array(w*h)
  const {table,nearest}=pal
  for(let y=0;y<h;y+=block)for(let x=0;x<w;x+=block) {
    const i=(y*w+x)*4
    if(a[i+3]<128)continue
    const q=(bayer[(y&3)*4+(x&3)]-7.5)*noise
    const r=Math.max(0,Math.min(255,a[i]+q))>>2
    const g=Math.max(0,Math.min(255,a[i+1]+q))>>2
    const b=Math.max(0,Math.min(255,a[i+2]+q))>>2
    const k=r*4096+g*64+b
    const index=table[k] || nearest(k)
    if(block===1)out[y*w+x]=index
    else for(let j=y;j<Math.min(h,y+block);j++)out.fill(index,j*w+x,j*w+Math.min(w,x+block))
  }
  return out
}

// 一張索引影像共用一個 4096 項 LZW 字典，每 255 bytes 切成一個 GIF 子區塊。
function lzw(pixels,w,left,top,right,bottom,dict) {
  const data=new Uint8Array((right-left+1)*(bottom-top+1)*2+16)
  let pos=0,bits=9,pack=0,n=0,next=258,prev=-1
  function put(code) {
    pack|=code<<n
    n+=bits
    while(n>=8){data[pos++]=pack;pack>>>=8;n-=8}
  }
  dict.fill(0)
  put(256)
  for(let y=top;y<=bottom;y++)for(let i=y*w+left;i<=y*w+right;i++) {
    const byte=pixels[i]
    if(prev<0){prev=byte; continue}
    const key=(prev<<8)|byte
    if(dict[key]) {prev=dict[key];continue}
    put(prev)
    if(next===1<<bits && bits<12)bits++
    if(next===4096) {
      put(256)
      bits=9;next=258
      dict.fill(0)
    } else dict[key]=next++
    prev=byte
  }
  put(prev)
  if(next===1<<bits && bits<12)bits++
  put(257)
  if(n)data[pos++]=pack
  return data.subarray(0,pos)
}

export function encodeGif(frames,w,h,seconds,transparent,progress) {
  const limit=3000000, dict=new Uint16Array(4096*256)
  // 一般照片只走第一輪。高雜訊或全畫面都變動時，先降低色數，再合併相鄰取樣。
  for(const [count,noise,block] of [[255,.76,1],[160,.34,1],[104,.18,2],[64,0,4],[48,0,8]]) {
    const pal=palette(frames,count)
    const out=new Uint8Array(limit+512)
    let n=0, last
    const u8=x=>{out[n++]=x}
    const u16=x=>{u8(x);u8(x>>8)}
    const chars=s=>{for(const ch of s)u8(ch.charCodeAt(0))}
    chars('GIF89a');u16(w);u16(h);u8(247);u16(0)
    out.set(pal.colors,n);n+=768
    u8(33);u8(255);u8(11);chars('NETSCAPE2.0');u8(3);u8(1);u16(0);u8(0)
    const delay=i=>Math.round(seconds*100*i/frames.length)
    for(let f=0;f<frames.length;f++) {
      const indexedFrame=indexed(frames[f](),w,h,pal,noise,block)
      const delta=indexedFrame.slice()
      let l=w,r=-1,t=h,b=-1
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++) {
        if(transparent ? !delta[i] : last && last[i]===delta[i]){delta[i]=0;continue}
        if(x<l)l=x
        if(x>r)r=x
        if(y<t)t=y
        if(y>b)b=y
      }
      if(r<0)l=r=t=b=0
      last=indexedFrame
      u8(33);u8(249);u8(4);u8(transparent?9:5);u16(Math.max(2,delay(f+1)-delay(f)));u16(0)
      u8(44);u16(l);u16(t);u16(r-l+1);u16(b-t+1);u8(0);u8(8)
      const bytes=lzw(delta,w,l,t,r,b,dict)
      if(n+bytes.length+Math.ceil(bytes.length/255)+2>limit){n=limit+1;break}
      for(let i=0;i<bytes.length;i+=255){
        const len=Math.min(255,bytes.length-i)
        u8(len);out.set(bytes.subarray(i,i+len),n);n+=len
      }
      u8(0)
      progress((f+1)/frames.length)
    }
    if(n<=limit){u8(59);return out.slice(0,n)}
  }
  throw new Error('動畫超出 3 MB，請縮短秒數')
}

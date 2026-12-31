// 以寬 1080 的設計座標排版，限動和方形共用角落與安全邊界。
export const backgrounds=[
  ['a','冰藍軌道','#2050bb','#95ceff','#193782'],
  ['b','橘汽海鹽','#95f4ef','#ffd497','#064c68'],
  ['c','銀粉流線','#d2cfef','#ff8dc8','#8b226b'],
  ['check','櫻桃棋盤','#ff2d78','#ff8cb5','#911753'],
  ['lagoon','泡泡潟湖','#005ce6','#00dac9','#004aa0'],
  ['daisy','蜜柑花園','#ff7523','#ffcc39','#a42c18'],
  ['disco','午夜舞池','#322175','#944dfe','#31106f'],
  ['lime','青檸脈衝','#95ea32','#1de2a0','#125c48'],
  ['denim','牛仔星屑','#2336cd','#345ae4','#142a8b'],
  ['transparent','透明','#ffffff','#ffffff','#443881'],
].map(([id,name,color,accent,ink])=>({id,name,color,accent,ink}))

const tau=2*Math.PI
function paper(width,height) {
  const canvas=document.createElement('canvas')
  canvas.width=width; canvas.height=height
  const g=canvas.getContext('2d',{willReadFrequently:true})
  g.scale(width/1080,width/1080)
  return g
}
function path(g,x,y,w,h,r,fill,stroke,line=2) {
  g.beginPath();g.roundRect(x,y,w,h,r)
  if(fill){g.fillStyle=fill;g.fill()}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.stroke()}
}
function disc(g,x,y,r,fill,stroke,line=2) {
  g.beginPath();g.arc(x,y,r,0,tau)
  if(fill){g.fillStyle=fill;g.fill()}
  if(stroke){g.lineWidth=line;g.strokeStyle=stroke;g.stroke()}
}
function star(g,x,y,r,color,n=4) {
  g.beginPath()
  for(let i=0;i<2*n;i++) {
    const t=i*Math.PI/n,k=i%2?(n===4?.22:.5):1
    g.lineTo(x+r*k*Math.sin(t),y-r*k*Math.cos(t))
  }
  g.fillStyle=color;g.fill()
}
function fade(g,x,y,r,color) {
  const m=g.createRadialGradient(x,y,0,x,y,r)
  m.addColorStop(0,color);m.addColorStop(1,color.slice(0,7)+'00')
  disc(g,x,y,r,m)
}
function gradient(g,h,stops){
  const m=g.createLinearGradient(0,0,0,h)
  stops.forEach((c,i)=>m.addColorStop(i/(stops.length-1),c))
  return m
}
function orbit(g,h,id) {
  const y=h*.48, x=id==='b'?678:540
  if(id==='b'){
    fade(g,67,210,804,'#7ff2fdfa')
    fade(g,1000,h-140,670,'#ffb134ce')
  }else {
    fade(g,540,y,640,'#ffffffda')
    fade(g,60,h*.3,490,id==='a'?'#60faffc9':'#ffb6e9ad')
  }
  const line=id==='b'?'#008fa665':'#ffffffb0'
  g.save()
  g.translate(x,y)
  disc(g,0,0,422,null,line,3)
  g.setLineDash([3,20]);disc(g,0,0,465,null,line,15)
  g.setLineDash([330,245]);disc(g,0,0,491,null,id==='c'?'#f1268c9c':line,7)
  g.restore()
  for(let i=0;i<5;i++) {
    g.beginPath()
    g.moveTo(0,h*.75-i*37)
    g.bezierCurveTo(560,h*.81-i*39,515,h*.21+i*69,1080,h*.26+i*35)
    g.strokeStyle=(id==='c' && i%2===0)?'#ff48a04a':line
    g.lineWidth=id==='c' && i%2===0?24:2
    g.stroke()
  }
  const top=.72*h
  g.fillStyle=line
  for(let i=-12;i<=12;i++){
    g.beginPath()
    g.moveTo(540+i*48,top);g.lineTo(540+i*165,h)
    g.strokeStyle=line;g.lineWidth=1.5;g.stroke()
  }
  for(let i=0;i<11;i++)g.fillRect(0,top+(h-top)*(i/11)**1.8,1080,1.5)
}
function pattern(g,h,id){
  if(id==='check'){
    g.save()
    g.translate(540,h/2);g.rotate(-.21)
    g.fillStyle='#ffd2ecb5'
    for(let j=-10;j<=10;j++)for(let i=-8;i<=8;i++)if((i+j)%2)g.fillRect(i*120,j*120,120,120)
    g.restore()
    fade(g,530,h*.47,650,'#fff1fcf2')
  } else if(id==='lagoon'){
    fade(g,250,h*.22,730,'#adfcffdc')
    for(let i=0;i<32;i++){
      const x=(i*389+92)%1100,y=(i*211+86)%h,r=22+(i*59)%117
      const c=g.createRadialGradient(x,y,0,x,y,r)
      c.addColorStop(0,'#ffffff00');c.addColorStop(.73,'#8b46ff15')
      c.addColorStop(.93,'#ffdcff73');c.addColorStop(1,'#bbffff88')
      disc(g,x,y,r,c,'#efffffd0')
      disc(g,x-r*.43,y-r*.56,r*.12,'#ffffffcc')
    }
  } else if(id==='daisy'){
    for(let j=0;j<h/220+1;j++)for(let i=0;i<6;i++){
      const x=i*230+100*(j%2), y=204*j+37
      for(let k=0;k<6;k++)disc(g,x+45*Math.cos(k*tau/6),y+45*Math.sin(k*tau/6),29,(i+j)%3?'#fff4cf':'#ff4f55')
      disc(g,x,y,28,(i+j)%3?'#ff9418':'#ffef59','#fff5ca',4)
    }
    fade(g,540,h*.5,510,'#ffea8eee')
  } else if(id==='disco'){
    fade(g,956,h*.42,570,'#ff34cae3')
    fade(g,230,h*.8,630,'#42afffd4')
    for(let i=0;i<12;i++) {
      g.beginPath();g.ellipse(565,h*.54,780,136+21*i,-.75,0,tau)
      g.lineWidth=i%4===0?7:2;g.strokeStyle=i%4===0?'#ffd2ffaa':'#adf7ff8a';g.stroke()
    }
    for(let i=0;i<21;i++)star(g,(119+i*167)%970+54,(122+i*347)%(h-120)+50,8+i%5*11,'#fff8a8')
  } else if(id==='lime'){
    for(let i=0;i<22;i++){
      g.beginPath()
      for(let x=-10;x<1100;x+=8)g.lineTo(x,i*115+60*Math.sin(x/85+i*.28))
      g.lineWidth=34;g.strokeStyle=i%2?'#edff6a':'#00bc9c9c';g.stroke()
    }
    fade(g,520,h*.45,680,'#f9ffc9ff')
  } else {
    g.setLineDash([11,11])
    for(let i=-21;i<=17;i++){
      g.beginPath();g.moveTo(i*110,0);g.lineTo(i*110+h,h)
      g.strokeStyle='#a3cbff97';g.lineWidth=2;g.stroke()
    }
    g.setLineDash([])
    for(let i=0;i<31;i++){
      const x=86+(i*373)%925,y=(i*227)%(h-180)+102
      star(g,x,y,24+i%4*16,i%3===0?'#ff92dc':'#fff5a7',5)
      star(g,x,y,14+i%4*13,'#2a4cda',5)
    }
  }
}
function frame(g,h,spec,caption) {
  const {id,ink}=spec,clear=id==='transparent'
  const silver=gradient(g,h,['#fff','#a9d0fa','#fff','#99a6e7','#fff'])
  if(!clear){
    path(g,26,26,1028,h-52,58,null,ink+'70',10)
    path(g,26,26,1028,h-52,58,null,silver,7)
    path(g,40,40,1000,h-80,47,null,'#ffffffba',2)
    path(g,67,62,274,48,26,'#fffffff5',ink+'60')
    g.fillStyle=ink
    g.font='bold 25px monospace'
    g.fillText('POCKET  /  '+String(backgrounds.indexOf(spec)+1).padStart(2,'0'),138,95)
    for(let j=0;j<4;j++)g.fillRect(88+9*j,89-j*6,6,7+j*6)
    for(let j=0;j<3;j++){
      disc(g,912+37*j,84,11,ink+'88','#ffffff',3)
      disc(g,909+37*j,81,4,'#fff')
    }
    for(const [x,y,r] of [[146,.26,38],[941,.33,53],[862,.77,35],[119,.68,23]]){
      star(g,x,y*h,r,'#fff')
      star(g,x+r*.82,y*h-r*.75,r*.31,'#fff')
    }
    for(let i=0;i<27;i++) {
      g.fillStyle='#ffffffee'
      g.fillRect(79+7*i,h-93,(i*5%4)+1,27)
    }
  }
  const text=String(caption??'').replace(/[\r\n\t]/g,' ')
  const chars=typeof Intl.Segmenter==='function' ? Array.from(new Intl.Segmenter('zh-Hant').segment(text),s=>s.segment) : Array.from(text)
  const line=chars.slice(0,16).join('').trim()
  if(line){
    g.font='bold 43px "PingFang TC","Microsoft JhengHei",sans-serif'
    const w=Math.min(850,Math.max(230,g.measureText(line).width+105))
    path(g,540-w/2,h-190,w,80,40,ink+'ba')
    path(g,540-w/2,h-197,w,80,40,'#fffffffa',ink,3)
    star(g,540-w/2+30,h-157,12,ink);star(g,540+w/2-30,h-157,12,ink)
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink
    g.fillText(line,540,h-155,w-86)
  }
  path(g,812,h-105,197,47,24,'#fffffff5',ink+'50')
  g.fillStyle=ink;g.textBaseline='middle';g.textAlign='center'
  g.font='bold 26px "PingFang TC","Microsoft JhengHei",sans-serif'
  g.fillText('明信片相機',914,h-80)
}
export function card(w,h,background,caption) {
  const spec=backgrounds.find(v=>v.id===(background?.id??background))??backgrounds[0]
  const height=1080*h/w, {id,color,accent}=spec
  const base=paper(w,h),front=paper(w,h),out=paper(w,h)
  const transparent=id==='transparent'
  if(!transparent){
    const stops={a:['#1c4fc4','#68b0ff','#ddf6ff','#91ace3','#214594'],b:['#eaf9ff','#fff','#daf1f6'],c:['#c3c1dd','#fbebff','#ff89c2']}
    base.fillStyle=gradient(base,height,stops[id]||[color,accent])
    base.fillRect(0,0,1080,height)
    if(stops[id])orbit(base,height,id)
    else pattern(base,height,id)
    base.save();base.translate(540,height*.81);base.scale(1,.17)
    fade(base,0,0,332,'#26154757');base.restore()
  }
  frame(front,height,spec,caption)
  out.resetTransform()
  return {
    transparent,
    compose(source,white=false) {
      if(transparent && white){out.fillStyle='#fff';out.fillRect(0,0,w,h)}
      else if(transparent)out.clearRect(0,0,w,h)
      else out.drawImage(base.canvas,0,0)
      out.drawImage(source,0,0,w,h)
      out.drawImage(front.canvas,0,0)
      return out.canvas
    },
    pixels() {
      return out.getImageData(0,0,w,h).data
    },
    dispose(){for(const g of [base,front,out])g.canvas.width=g.canvas.height=0},
  }
}

import { sparkle, icon } from './art.js'
import { heart, sprite, snooze } from './sprites.js'
import { fortune, price } from './home.js'

export const petTop = h => h-60
const pad = n => String(n).padStart(2,'0')
const face = (s,f) => {
  if(s.reaction) return s.reaction.face
  if(s.asleep || f%72>=58) return 'sleep'
  if(f%72>=44) return 'look'
  return 'walk'
}

function fireworks(p,t,f,y) {
  const cx=p.w/2
  for(const sign of [-1,1]) {
    const phase=(f+(sign===1?3:0))%8
    const x=cx+sign*(cx-19), cy=y+sign*7
    for(let j=0;j<12;j++) {
      const a=j*Math.PI/6, r=4+phase*2
      const dx=Math.sin(a), dy=Math.cos(a)
      p.rect(x+dx*r,cy+dy*r,2,2,j%2?t.hot:t.ink)
      if(phase<6)p.dot(x+dx*(r-3),cy+dy*(r-3),t.mid)
    }
    sparkle(p,x,cy,2,t.hot)
  }
  p.rect(cx-26,y-9,52,19,t.ink)
  p.text('2027',cx,y-6,t.bg,2)
}

// 待機角色和觸控共用同一個座標。乙在月曆右側留出走道。
export function position(t,s,f) {
  const [w,h]=t.main
  const side=t.id==='b'&&!s.photo
  const distance=side?7:w-36
  const n=s.asleep?0:Math.min(44,f%72)
  const x=(side?w-20:18)+Math.round(distance*(1-Math.abs(n/22-1)))
  return {x,y:h-(s.photo?44:32)}
}
export function hint(t,s,f) {
  const {x,y}=position(t,s,f)
  const [w]=t.main
  const side=t.id==='b'&&!s.photo
  if(['sleep','look'].includes(face(s,f)) || !(s.reaction || f%72<20 || s.reduced))return null
  const word=s.reaction?.word || '點我'
  if(s.showFireworks) {
    const sign=x<w/2?1:-1
    return {word,cx:x+sign*33,top:y-9,sign}
  }
  return {word,cx:side?w-18:Math.max(18,Math.min(w-18,x)),top:y-(side?42:34),sign:0}
}
export function idleFriend(p,t,s,f) {
  const {x,y}=position(t,s,f), mood=face(s,f)
  const side=t.id==='b'&&!s.photo
  if(s.showFireworks) {
    const cy=s.photo?y-31:t.id==='c'?72:88
    if(side) p.rect(0,66,p.w,p.h-86,t.bg)
    fireworks(p,t,s.reduced?4:f,cy)
  }
  if(!side) {
    // 避免桌布、地球經緯線穿過角色的輪廓。
    p.rect(x-12,y-11,25,21,t.bg)
  }
  sprite(p,t,x,y,s.pet,mood,f)
  if(mood==='sleep') snooze(p,x+7,y-15,t.ink)
  else if(mood==='look') {
    p.frame(x-6,y-26,13,12,t.ink)
    p.rect(x-5,y-25,11,10,t.bg)
    p.rect(x,y-24,1,5,t.ink)
    p.rect(x,y-20,4,1,t.ink)
  } else {
    const bubble=hint(t,s,f)
    if(!bubble)return
    const {word,cx,top,sign}=bubble
    p.rect(cx-17,top,34,18,t.ink)
    p.label(word,cx,top+1,t.bg)
    for(let i=0;i<3;i++) {
      if(sign)p.rect(x+sign*(16-i),y-2+i,1,5-i*2,t.ink)
      else p.rect(x-2+i,top+18+i,5-i*2,1,t.ink)
    }
  }
}

export function peeking(s,f) {
  return s.closed && s.reaction || s.state==='idle' && !s.reduced && f%48>=36
}
export function peek(p,t,s,f) {
  const palette={...t,bg:t.back,ink:t.dark,mid:t.dark,hot:t.dark,blue:t.back}
  const x=p.w-14
  p.rect(0,p.h-15,p.w,15,t.back)
  p.text('HELLO',22,p.h-11,t.dark)
  const y=p.h-4+(s.reduced?0:[2,0,-1,0][f%4])
  sprite(p,palette,x,y,s.pet,s.reaction?.face || 'look',f)
}

function meters(p,t,s,f) {
  const {w,h}=p,pet=s.pet, cx=Math.floor(w/4), top=petTop(h)
  const cy=Math.floor((top+32)/2), mood=s.reaction?.face || (s.asleep?'sleep':'walk')
  if (s.reaction) p.label(s.reaction.title,w/2,15,t.ink)
  else {
    p.label(pet.name,cx,15,t.ink)
    for(let i=0;i<3;i++) {
      const x=2*cx-5+i*6
      p.frame(x,19,5,6,t.ink)
      if(i<pet.level) p.rect(x+1,20,3,4,t.hot)
    }
    p.text(Math.min(9999,s.home.data.points)+'P',w-18,19,t.ink)
  }
  sprite(p,t,cx,cy,pet,mood,f,2)
  if(mood==='sleep') snooze(p,cx+15,cy-20,t.ink)
  if(mood==='joy' || mood==='shy') heart(p,cx-18,cy-17,t.hot)
  if(mood==='eat') {
    p.rect(cx-6,cy+9,12,8,t.ink)
    p.rect(cx-5,cy+10,10,6,t.id==='a'?t.bg:t.hot)
    for(let i=0;i<4;i++)p.dot(cx-3+i*2,cy+12+i%2*2,t.ink)
  }
  const mx=w-cx, bar=cx*2-10
  for(const [i,label,val] of [[0,'開心',pet.joy],[1,'肚子',pet.food]]) {
    const y=31+i*Math.floor((top-31)/2)
    p.label(label,mx,y,t.ink)
    p.frame(mx-bar/2,y+16,bar,6,t.ink)
    p.rect(mx-bar/2+1,y+17,Math.round((bar-2)*val/100),4,i===0?t.hot:t.mid)
    for(let j=1;j<5;j++)p.rect(mx-bar/2+bar*j/5,y+17,1,4,t.bg)
  }
  const actions=[s.home.data.points>=price?'餵'+price+'P':'賺點','陪玩',s.asleep?'叫醒':'哄睡','抽籤']
  actions.forEach((text,i)=>{
    const x=(i%2)*w/2,y=top+Math.floor(i/2)*20
    const selected=s.row===i
    if(selected)p.rect(x+1,y,w/2-2,19,t.ink)
    else p.frame(x+1,y,w/2-2,19,t.mid)
    p.label(text,x+cx,y+1,selected?t.bg:t.ink)
  })
  return ['確定','返回']
}

function paper(p,t,s,d,f) {
  const draw=s.state==='fortune'
  const [title,...lines]=draw?fortune(d):[s.pet.name+'來信',...s.letter]
  const {w,h}=p,cx=w/2
  const y=h-23
  p.frame(3,16,w-6,y-15,t.ink)
  p.rect(5,18,w-10,19,t.ink)
  p.label(title,cx,19,t.bg)
  if(draw) {
    p.text(pad(d.getMonth()+1)+'/'+pad(d.getDate()),cx,41,t.ink)
    for(const side of [-1,1])sparkle(p,cx+side*23,44,2,t.hot)
  }
  lines.forEach((line,i)=>p.label(line,cx,(draw?52:39)+i*(h===136?17:20),t.ink))
  sprite(p,t,cx,y-10,s.pet,draw?'joy':'shy',f)
  for(const side of [-1,1])heart(p,cx+side*22,y-9,t.hot)
  return [draw?'收好':'找牠','返回']
}

export function drawCompanion(p,t,s,d,f) {
  if(s.state==='pet')return meters(p,t,s,f)
  if(s.state==='fortune'||s.state==='note')return paper(p,t,s,d,f)
  const {w,h}=p,cx=w/2
  if(s.state==='visit') {
    icon(p,3,14,24,t,1)
    p.label(s.pet.name+'來電',cx+5,16,t.ink)
    sprite(p,t,cx,(h+10)/2,s.pet,'joy',f,3)
    for(const sign of [-1,1])for(let i=0;i<3;i++) {
      const size=2+(i+f)%3*3
      p.rect(cx+sign*(37+i*5),h/2-size,2,size*2+1,t.hot)
    }
    return ['接聽','掛斷']
  }
  const y=h-67
  p.label(s.pet.name,23,17,t.ink)
  p.text((s.line+1)+'/3',w-16,22,t.ink)
  sprite(p,t,cx,y-12,s.pet,['look','shy','joy'][s.line],f)
  p.frame(3,y,w-6,44,t.ink)
  for(let i=0;i<4;i++)p.rect(cx-3+i,y-i,7-i*2,1,t.ink)
  s.pet.chat[s.line].forEach((line,i)=>p.label(line,cx,y+4+i*19,t.ink))
  return [s.line===2?'抱抱':'下句','掛斷']
}

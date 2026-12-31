import { icon, sparkle } from './art.js'
import { sprite } from './sprites.js'
import { songs, gameNames, lead } from './arcade.js'
import { pad } from './content.js'

export function drawList(p,t,s,top,step) {
  const song=s.state==='songs', cx=p.w/2
  const entries=song?songs.map(x=>x.title):gameNames
  icon(p,song?5:7,11,24,t,1)
  p.label(song?'節奏點點':'遊戲',cx+4,16,t.ink)
  for(const [i,name] of entries.entries()) {
    const y=top+i*step, active=s.row===i, ink=active?t.bg:t.ink
    if(active)p.rect(2,y,p.w-4,step-1,t.ink)
    p.label(name,cx+6,y+Math.floor((step-16)/2),ink)
    if(song)p.text(i+1,13,y+Math.floor(step/2)-4,ink)
    else if(i===0) {
      for(let j=0;j<4;j++)p.rect(9+j%2*5,y+step/2+2-Math.floor(j/2)*5,4,4,ink)
      p.rect(14,y+step/2-8,4,4,ink)
      p.dot(16,y+step/2-7,active?t.ink:t.bg)
    } else icon(p,i===1?5:4,13,y+Math.floor(step/2),{...t,ink,hot:ink,bg:active?t.ink:t.bg,mid:ink},1)
  }
  return ['選擇','返回']
}

function summary(p,t,s,g,best) {
  const {w,h}=p,cx=w/2, music=g.mode==='rhythm'
  if(g.phase==='over') {
    const ratio=g.score/((g.notes.length+g.extra)*(music?3:2))
    const grade=ratio>=.9?'S':ratio>=.75?'A':ratio>=.55?'B':'C'
    p.label(music?'節奏評分':'星星評分',cx,17,t.ink)
    p.rect(cx-15,36,30,27,t.ink)
    p.text(grade,cx,39,t.bg,3)
    for(const side of [-1,1]) {
      sparkle(p,cx+side*29,50,4,t.hot)
      sparkle(p,cx+side*38,41,2,t.mid)
    }
    p.label('得分 '+g.score+'P',cx,66,t.ink)
    p.label('最高 '+best+'P',cx,83,t.ink)
    p.text('COMBO '+pad(g.streak)+'  '+g.hits+'/'+g.notes.length,cx,h-30,t.ink)
    return ['再玩','返回']
  }
  p.label(music?songs[g.index].title:'接星星',cx,16,t.ink)
  p.text('BEST '+pad(best)+'P',cx,35,t.ink)
  if(music) {
    p.label('碰線按456',cx,47,t.ink)
    for(let i=0;i<3;i++)icon(p,5,cx+24*(i-1),71,t,1)
    p.rect(5,h-44,w-10,20,t.ink)
    p.label('0 音樂'+(g.audio?'開':'關'),cx,h-42,t.bg)
  } else {
    sprite(p,t,cx,58,s.pet,'look',0)
    for(const side of [-1,1])icon(p,4,cx+side*25,54,t,1)
    p.label('左右移動',cx,72,t.ink)
    p.label('限時30秒',cx,91,t.ink)
  }
  return [g.phase==='paused'?'繼續':'開始','返回']
}

function rhythm(p,t,g) {
  const {w,h}=p, target=h-33
  p.rect(0,target-2,w,5,t.mid)
  p.rect(0,target,w,1,t.ink)
  for(let i=0;i<3;i++) {
    const x=w*(i+.5)/3
    if(i)p.rect(Math.round(w*i/3),34,1,target-28,t.mid)
    p.rect(x-9,target-6,19,13,t.ink)
    p.text(4+i,x,target-3,t.bg)
    p.rect(x-3,target+8,7,1,t.hot)
  }
  for(let j=g.next;j<g.notes.length;j++) {
    const n=g.notes[j], left=n.at-g.time
    if(left>lead)break
    const x=(n.lane+.5)*w/3, y=target-left/lead*(target-40)
    p.rect(x-11,y-4,23,9,t.ink)
    p.rect(x-10,y-3,21,7,t.id==='a'?t.bg:t.hot)
    p.rect(x-8,y-2,6,1,t.id==='a'?t.ink:t.bg)
    p.rect(x+6,y-2,2,1,t.id==='a'?t.ink:t.bg)
  }
}

function stars(p,t,s,g) {
  const {w,h}=p
  const floor=h-34
  for(let i=1;i<5;i++)for(let y=38;y<floor;y+=6)p.dot(w*i/5,y,t.mid)
  for(let j=g.next;j<g.notes.length;j++) {
    const n=g.notes[j],left=n.at-g.time
    if(left>lead)break
    const x=w*(n.lane+.5)/5, y=floor-7-left/lead*(floor-48)
    icon(p,4,Math.round(x),Math.round(y),t,1)
    sparkle(p,x-5,y-8,1,t.hot)
    p.dot(x+3,y-9,t.mid)
  }
  const x=w*(g.lane+.5)/5
  const happy=g.mark==='接住'&&g.time<g.until
  sprite(p,t,x,floor,s.pet,happy?'joy':'look',0)
  p.rect(w*g.lane/5,h-23,Math.floor(w/5),2,t.hot)
}

export function drawRound(p,t,s) {
  const g=s.round,cx=p.w/2
  if(g.phase!=='playing')return summary(p,t,s,g,s.home.data.best[g.record]||0)
  const music=g.mode==='rhythm'
  p.text(pad(g.score)+'P',17,21,t.ink)
  p.text(music?'C'+pad(g.combo):pad(Math.ceil(30-g.time))+'S',p.w-16,21,t.ink)
  if(!s.reduced && g.time<g.until)p.label(g.mark,cx,16,t.ink)
  else if(music) p.text('COMBO',cx,20,t.ink)
  else p.text('C'+pad(g.combo),cx,20,t.ink)
  p.rect(1,32,p.w-2,1,t.ink)
  p.rect(1,31,(p.w-2)*g.time/g.duration,2,t.hot)
  if(music)rhythm(p,t,g)
  else stars(p,t,s,g)
  return ['暫停','返回']
}

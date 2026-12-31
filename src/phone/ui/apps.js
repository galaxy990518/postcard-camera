import { icon, sparkle } from './art.js'
import { actions, mail, tracks, pad } from './content.js'
import { cols, rows } from './snake.js'
import { drawList, drawRound } from './playfield.js'
import { songs, games } from './arcade.js'
import { drawCompanion } from './companion.js'

export const listSizes = { mail: mail.length, music: tracks.length, settings: actions.length, games:games.length, songs:songs.length }
export const listTop = state => state === 'music' || state==='songs' ? 34 : 39
export const rowSize = (h, state) => Math.floor((h - 20 - listTop(state)) / listSizes[state])
export const dialTop = 36
export const dialStep = h => Math.floor((h - 20 - dialTop - 20) / 4)
const days = 'SMTWTFS'

function arrow(p,x,y,dir,color) {
  for (let i=0; i<5; i++) p.rect(x-dir*i,y-i,1,2*i+1,color)
}

function heading(p,t,index,title) {
  icon(p,index,11,25,t,1)
  p.label(title,p.w/2,17,t.ink)
  p.rect(3,35,p.w-6,1,t.mid)
}

function list(p,t,s,f) {
  const { state, row, playing } = s
  const { w, h } = p, cx = w / 2
  const step = rowSize(h,state)
  if (state === 'music') {
    icon(p,5,11,24,t,1)
    for (let j=0; j<14; j++) {
      const height = playing < 0 ? 2 : 2 + (j*5 + f*3 + j*f) % 13
      p.rect(cx-27+j*4,31-height,3,height,t.mid)
      p.rect(cx-27+j*4,30-height,3,1,t.hot)
    }
    p.text(pad(playing < 0 ? row+1 : playing+1),w-10,21,t.ink)
  } else heading(p,t,state === 'mail' ? 2 : 8,state === 'mail' ? '收件匣' : '設定')
  for (let i=0; i<listSizes[state]; i++) {
    const y = listTop(state) + step*i + Math.floor(step/2)
    const active = i === row, ink = active ? t.bg : t.ink
    const accent = active && t.id === 'a' ? t.bg : t.hot
    if (active) p.rect(2,y-Math.floor(step/2),w-4,step-1,t.ink)
    if (state === 'settings') {
      p.label(i === 0 ? '按鍵音 ' + (s.tones ? '開' : '關') : actions[i],cx,y-8,ink)
      arrow(p,10,y,1,accent)
    } else if (state === 'mail') {
      p.frame(7,y-4,12,9,ink)
      for (let j=0; j<5; j++) {
        p.dot(8+j,y-3+j,ink)
        p.dot(17-j,y-3+j,ink)
      }
      if (!s.read[i]) p.rect(16,y-6,4,4,accent)
      p.label(mail[i][0],cx+6,y-8,ink)
    } else {
      if (playing === i) arrow(p,15,y,1,accent)
      else p.text(i+1,11,y-3,ink)
      p.label(tracks[i][0],cx+4,y-8,ink)
    }
  }
  return [state === 'music' ? (playing === row ? '停止' : '播放') : state === 'mail' ? '打開' : '確定','返回']
}

function letter(p,t,s) {
  const [name,...lines] = mail[s.row]
  heading(p,t,2,name)
  const step = Math.floor((p.h-69)/3)
  lines.forEach((str,i)=>p.label(str,p.w/2,39+i*step,t.ink))
  p.text((s.row+1)+'/3',p.w/2,p.h-30,t.ink)
  for (const side of [-1,1]) sparkle(p,p.w/2+side*23,p.h-27,2,t.hot)
  return ['下封','返回']
}

function phoneBook(p,t,s) {
  const cx = p.w/2, step = dialStep(p.h)
  if (s.number) p.text(s.number,cx, s.number.length>8 ? 21 : 17,t.ink,s.number.length>8 ? 1 : 2)
  else p.label('輸入號碼',cx,16,t.ink)
  for (let i=0; i<12; i++) {
    const x = Math.round(cx + (i%3-1)*p.w/3)
    const y = dialTop + Math.floor(i/3)*step + Math.floor(step/2)
    const ch = '123456789*0#'[i]
    p.text(ch,x,y-4,t.ink)
    p.rect(x-12,y+5,25,1,t.mid)
  }
  p.rect(3,p.h-40,p.w-6,19,t.id==='a' ? t.ink : t.mid)
  p.label('假裝來電',cx,p.h-39,t.id==='a' ? t.bg : t.ink)
  return [s.number ? '撥號' : '來電',s.number ? '刪除' : '返回']
}

function month(p,t,d,offset) {
  const date = new Date(d.getFullYear(),d.getMonth()+offset,1)
  const y = date.getFullYear(), m = date.getMonth()
  const last = new Date(y,m+1,0).getDate()
  const cx=p.w/2, gap=t.id==='c' ? 14 : 16
  const step = Math.floor((p.h-70)/6)
  p.text(y+'/'+pad(m+1),cx,18,t.ink,2)
  arrow(p,5,25,-1,t.hot)
  arrow(p,p.w-6,25,1,t.hot)
  p.rect(1,36,p.w-2,12,t.ink)
  for (let i=0; i<7; i++) p.text(days[i],cx+gap*(i-3),38,i===0 && t.id!=='a' ? t.hot : t.bg)
  for (let day=1; day<=last; day++) {
    const n = day-1+date.getDay(), col=n%7
    const x = cx+gap*(col-3), top = 51 + Math.floor(n/7)*step
    const today = !offset && d.getDate()===day
    if (today) p.rect(x-6,top-1,13,9,t.ink)
    p.text(day,x,top,today ? t.bg : col===0 ? t.hot : t.ink)
  }
  return ['今天','返回']
}

function snake(p,t,game) {
  const { w,h }=p, cx=w/2, s=t.id==='c'?6:7
  const left=cx-s*cols/2, top=h-23-rows*s
  const compact = w < 112 && game.best >= 100
  p.label((compact ? '分' : '得分')+pad(game.score),Math.floor(cx/2),top-22,t.ink)
  p.label((compact ? '高' : '最高')+pad(game.best),w-Math.floor(cx/2),top-22,t.ink)
  p.frame(left-2,top-2,cols*s+3,rows*s+3,t.ink)
  const x=i=>left+(i%cols)*s, y=i=>top+Math.floor(i/cols)*s
  if (game.food != null) {
    const a=x(game.food), b=y(game.food)
    p.rect(a+1,b,s-3,s-1,t.hot)
    p.rect(a,b+1,s-1,s-3,t.hot)
    p.dot(a+1,b+1,t.bg)
  }
  game.body.forEach((i,k)=>{
    p.rect(x(i),y(i),s-1,s-1,k ? t.mid : t.ink)
    if (!k) {
      p.dot(x(i)+1,y(i)+1,t.bg)
      p.dot(x(i)+s-3,y(i)+1,t.bg)
    } else p.frame(x(i),y(i),s-1,s-1,t.ink)
  })
  const label = { ready:'滑動開始', paused:'暫停中', over:'遊戲結束' }[game.phase]
  if (label) {
    p.rect(cx-37,top+9,74,20,t.ink)
    p.label(label,cx,top+11,t.bg)
  }
  return [{ready:'開始',paused:'繼續',playing:'暫停',over:'再玩'}[game.phase],'返回']
}

export function drawApp(p,t,s,d,f) {
  switch (s.state) {
    case 'mail': case 'settings': case 'music': return list(p,t,s,f)
    case 'letter': return letter(p,t,s)
    case 'phone': return phoneBook(p,t,s)
    case 'calendar': return month(p,t,d,s.offset)
    case 'game': return snake(p,t,s.game)
    case 'games': case 'songs': return drawList(p,t,s,listTop(s.state),rowSize(p.h,s.state))
    case 'rhythm': case 'stars': return drawRound(p,t,s)
    default: return drawCompanion(p,t,s,d,f)
  }
}

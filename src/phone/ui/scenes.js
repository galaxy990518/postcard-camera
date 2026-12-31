import { butterfly, globe, icon, items, ring, sparkle } from './art.js'
import { threshold } from './photo.js'
import { drawApp } from './apps.js'
import { idleFriend, peeking, peek } from './companion.js'

export const skins = {
  a: { id: 'a', main: [120, 152], outer: [76, 58], bg: '#b7edff', ink: '#082968', mid: '#082968', hot: '#082968', back: '#9be5ff', dark: '#06235b' },
  b: { id: 'b', main: [120, 152], outer: [76, 50], bg: '#e3fffc', ink: '#044755', mid: '#0aa8af', hot: '#ff7416', back: '#ffab29', dark: '#512000' },
  c: { id: 'c', main: [104, 136], outer: [72, 48], bg: '#fff1fa', ink: '#3b0c42', mid: '#ffabd5', hot: '#fc358e', pink: '#ffabd5', blue: '#50eaff', back: '#55efe1', dark: '#073756' },
}
const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const pad = v => String(v).padStart(2, '0')
const hhmm = d => pad(d.getHours()) + ':' + pad(d.getMinutes())
const timer = sec => pad(Math.floor(sec / 60)) + ':' + pad(Math.floor(sec % 60))
const md = d => pad(d.getMonth() + 1) + '/' + pad(d.getDate())
const week = d => '(' + '日一二三四五六'[d.getDay()] + ')'

function status(p, t, info, outer = false) {
  const inverted = !outer && t.id === 'b'
  const ink = outer ? t.dark : inverted ? t.bg : t.ink
  const fill = inverted ? t.hot : ink
  const { w, rect, frame, text } = p
  if (!outer) rect(0, 0, w, 14, inverted ? t.ink : t.bg)
  if (!outer && !inverted || outer && t.id === 'a') rect(0, 13, w, 1, ink)
  if (outer && t.id === 'c') for (let i = 4; i < w - 4; i += 2) p.dot(i, 12, ink)
  const y = outer && t.id !== 'a' ? 2 : 3
  for (let i = 0; i < 4; i++) rect(4 + i * 3, y + 6 - (i < info.signal ? i * 2 : 0), 2, i < info.signal ? 2 + 2 * i : 1, ink)
  frame(w - 19, y, 14, 8, ink)
  rect(w - 5, y + 2, 2, 4, ink)
  for (let i = 0; i < Math.round(info.battery * 4); i++) rect(w - 17 + i * 3, y + 2, 2, 4, fill)
  if (inverted && !(info.state === 'idle' && info.photo)) text('PACKET', w / 2, 4, t.bg)
  else if (outer && t.id === 'b') {
    frame(w / 2 - 5, y, 10, 7, ink)
    for (let i = 1; i <= 4; i++) {
      p.dot(w / 2 - 5 + i, y + i, ink)
      p.dot(w / 2 + 4 - i, y + i, ink)
    }
  }
}

function soft(p, t, left, right) {
  const { w, h, rect, label } = p, y = h - 20
  rect(0, y, w, 20, t.ink)
  for (const [str, x] of [[left, 22], [right, w - 22]]) {
    if (!str) continue
    const reverse = t.id === 'a'
    if (reverse) rect(x - 20, y + 1, 40, 18, t.bg)
    label(str, x, y + 2, reverse ? t.ink : t.bg)
  }
  if (t.id === 'b') rect(w / 2 - 5, y + 8, 10, 5, t.hot)
  if (t.id === 'c') butterfly(p, w / 2, y + 10, { ink: t.mid, bg: t.blue }, 0, true)
}

function calendar(p, d, t) {
  const start = new Date(d.getFullYear(), d.getMonth(), 1).getDay()
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  const step = start + last > 35 ? 9 : 10
  const top = step === 9 ? 78 : 80
  p.rect(4, 65, 112, 1, t.mid)
  for (let col = 0; col < 7; col++) p.text(days[col][0], 7 + col * 12, 68, col ? t.mid : t.hot)
  for (let n = 1; n <= last; n++) {
    const slot = start + n - 1, col = slot % 7, row = Math.floor(slot / 7)
    const x = 7 + col * 12, y = top + step * row
    const today = n === d.getDate()
    if (today) p.rect(x - 6, y - 1, 12, 9, t.hot)
    p.text(n, x, y, today ? t.ink : col === 0 ? t.hot : t.ink)
  }
}

function wings(p, cx, cy, t, f) {
  ring(p, cx, cy, 29, t.bg)
  ring(p, cx, cy, 26, t.bg, true, f)
  butterfly(p, cx, cy + [0, -1, -2, -1, 0, 1, 2, 1][f % 8], t, f)
  sparkle(p, cx + 20, cy - 21, 2 + (f % 4), t.bg)
  sparkle(p, cx - 22, cy + 18, 4 - (f % 4), t.bg)
}

function idle(p, t, d, f, photo, info) {
  const { id, ink, bg } = t
  if (photo) {
    p.g.drawImage(photo, 0, 14)
    p.text(hhmm(d), p.w / 2, 4, id === 'b' ? t.bg : ink)
    p.rect(0, p.h - 32, p.w, 12, bg)
    p.text(md(d) + ' ' + days[d.getDay()], p.w / 2, p.h - 30, ink)
  } else if (id === 'a') {
    p.clock(id, hhmm(d), 60, 19, ink, true)
    p.label(pad(d.getMonth() + 1) + '月' + pad(d.getDate()) + '日 ' + week(d), 60, 52, ink)
    if (!info.showFireworks) globe(p, 60, 101, 26, t, f)
    sparkle(p, 22, 86, 1 + (f % 3), ink)
    sparkle(p, 97, 116, 2 - (f % 3), ink)
  } else if (id === 'b') {
    p.clock(id, hhmm(d), 37, 19, ink, true)
    p.text(d.getFullYear() + ' ' + md(d), 34, 48, ink)
    p.text(days[d.getDay()], 13, 57, t.hot)
    globe(p, 94, 42, 15, t, f)
    calendar(p, d, t)
  } else {
    p.clock(id, hhmm(d), 51, 20, bg, true)
    p.clock(id, hhmm(d), 50, 19, ink, true)
    p.text(md(d) + ' ' + days[d.getDay()], 34, 46, ink)
    if (!info.showFireworks) wings(p, 66, 84, t, f)
    butterfly(p, 16, 73 + (f % 3), { ink: bg, bg: t.hot }, f, true)
    butterfly(p, 26, 96 - (f % 3), { ink: bg, bg: t.blue }, f + 2, true)
    sparkle(p, 28, 63, 2, bg)
  }
  idleFriend(p,t,info,f)
  soft(p, t, '選單', '相簿')
}

function menu(p, t, pick) {
  const step = t.id === 'c' ? 27 : 32
  for (let i = 0; i < 9; i++) {
    const x = p.w / 2 + (i % 3 - 1) * (step + 4)
    const y = 16 + Math.floor(i / 3) * step + Math.floor(step / 2)
    if (i === pick) {
      p.rect(x - 14, y - 13, 28, 26, t.ink)
      icon(p, i, x, y, { ink: t.bg, bg: t.ink, mid: t.id === 'a' ? t.bg : t.mid, hot: t.id === 'a' ? t.bg : t.hot })
    } else icon(p, i, x, y, t)
  }
  p.label(items[pick], p.w / 2, p.h - 38, t.ink)
  soft(p, t, '選擇', '返回')
}

function album(p, t, photo, index, count) {
  const { w, h } = p
  if (photo) {
    p.g.drawImage(photo, Math.floor((w - photo.width) / 2), 14 + Math.floor((h - 46 - photo.height) / 2))
    p.text(pad(index + 1) + '/' + pad(count), w / 2, h - 30, t.ink)
    if (count > 1) for (let i = 0; i < 4; i++) {
      p.rect(6 + i, h - 27 - i, 1, i * 2 + 1, t.ink)
      p.rect(w - 7 - i, h - 27 - i, 1, i * 2 + 1, t.ink)
    }
  } else {
    icon(p, 1, w / 2, h / 2 - 15, t, 3)
    p.label('還沒有照片', w / 2, h / 2 + 9, t.ink)
  }
  soft(p, t, photo ? '桌布' : '新增', '返回')
}

function phone(p, t, name, state, since, f) {
  const talk = state === 'talk', dial = state === 'dial'
  const { w, h } = p, cx = w / 2, cy = (h - 46) / 2
  const shake = state === 'call' && f % 10 < 6 ? (f % 2 ? -2 : 2) : 0
  ring(p, cx, cy, 22, t.mid)
  ring(p, cx, cy, talk ? 25 : 24 + (f % 6), t.hot, true, f)
  icon(p, 3, cx + shake, cy, t, 3)
  p.label(name, cx, h - 61, t.ink)
  if (talk) {
    p.text(timer(since), cx, h - 39, t.ink, 2)
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
      const r = [2, 5, 8, 4, 1][(i + f) % 5]
      p.rect(cx + side * (30 + 3 * i), cy - r, 2, 2 * r + 1, t.hot)
    }
    soft(p, t, '', '掛斷')
  } else {
    p.label(dial ? '撥號中' : '來電中', cx, h - 40, t.ink)
    for (const k of [-1, 1]) for (let j = 0; j <= (f >> 1) % 3; j++) p.rect(cx + k * (29 + j * 5) - 1, h - 33, 3, 3, t.hot)
    soft(p, t, dial ? '接通' : '接聽', '掛斷')
  }
}

function boot(p, t, since, f, outer) {
  const x = p.w / 2, y = p.h / 2
  const ink = outer ? t.dark : t.ink
  if (!outer) {
    if (t.id === 'c') wings(p, x, y - 16, t, f)
    else globe(p, x, y - 16, t.id === 'a' ? 30 : 27, t, f)
  }
  const base = outer ? y - 12 : y + 22
  Array.from('HELLO').forEach((c, i) => {
    if (f >= i) p.text(c, x + 12 * (i - 2), base - Math.max(0, 3 - Math.abs(f - i - 2)), ink, 2)
  })
  p.frame(x - 29, base + 21, 58, 7, ink)
  for (let i = 0; i < Math.floor(14 * Math.min(1, since / 2.4)); i++) p.rect(x - 27 + i * 4, base + 23, 3, 3, outer ? ink : t.hot)
}

// 桃紅背光只用三種色階交錯，靜態底圖在每次換機後重建一次。
function pinkPaper(p, t) {
  const colors = [t.hot, t.mid, t.bg]
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const level = (y - 14) / (p.h - 34) * 1.45 + .25 * Math.sin(x / 19 + y / 24)
    p.dot(x, y, colors[Math.max(0, Math.min(2, Math.floor(level + threshold(x, y))))])
  }
  return p.g.getImageData(0, 0, p.w, p.h)
}

export function drawMain(p, t, info, d, f, photo) {
  const { state, since } = info
  if (state === 'off') return p.rect(0, 0, p.w, p.h, '#111a2a')
  const pink = t.id === 'c' && (state === 'boot' || state === 'idle' && !photo)
  if (pink) p.g.putImageData(p.paper ??= pinkPaper(p, t), 0, 0)
  else p.rect(0, 0, p.w, p.h, t.bg)
  if (state === 'boot') return boot(p, t, since, f, false)
  status(p, t, info)
  switch (state) {
    case 'menu': return menu(p, t, info.pick)
    case 'album': return album(p, t, photo, info.index, info.photos.length)
    case 'call': case 'talk': case 'dial': return phone(p, t, info.outgoing ? info.number : info.name, state, since, f)
    case 'idle': return idle(p, t, d, f, photo, info)
    default: soft(p,t,...drawApp(p,t,info,d,f))
  }
}

export function drawOuter(p, t, info, d, f) {
  const { state, since } = info
  const { w, h, rect, text, clock, label } = p, cx = w / 2
  const { id, dark: ink } = t
  if (state === 'off') return rect(0, 0, w, h, '#111a2a')
  let back = t.back
  if (id === 'b') {
    back = p.g.createRadialGradient(13, 23, 0, 13, 23, 66)
    back.addColorStop(0, '#ffeaa1')
    back.addColorStop(1, '#ff8b14')
  }
  rect(0, 0, w, h, back)
  if (state === 'boot') return boot(p, t, since, f, true)
  status(p, t, info, true)
  if (state === 'call' || state==='visit') {
    const y = id === 'a' ? 27 : 22
    icon(p, 3, cx + (f % 2 ? 1 : -1), y, { ink, mid: ink, bg: back }, id === 'a' ? 2 : 1)
    for (const side of [-1, 1]) for (let j = 0; j <= (f >> 1) % 3; j++) {
      const x = cx + side * (15 + 3 * j)
      rect(x, y - j - 1, 1, j * 2 + 3, ink)
    }
    label(state==='visit'?info.pet.name:info.name, cx, h - 17, ink)
  } else if (state === 'dial') {
    text(info.number, cx, 16, ink)
    label('撥號中', cx, h - 18, ink)
  } else if (state === 'talk') {
    text(timer(since), cx, id === 'a' ? 19 : 14, ink, 2)
    label('通話中', cx, h - 17, ink)
  } else if (id === 'a') {
    clock(id, hhmm(d), cx, 19, ink)
    text(md(d) + ' ' + week(d), cx, 44, ink)
  } else if (id === 'b') {
    clock(id, hhmm(d), cx, 13, ink)
    rect(0, 37, w, 1, ink)
    text(md(d), 18, 40, ink)
    text(days[d.getDay()], 63, 40, ink)
  } else {
    clock(id, hhmm(d), cx, 16, ink)
    text(md(d), 19, 35, ink)
    text(days[d.getDay()], 46, 35, ink)
    butterfly(p, 63, 38, { ink, bg: t.back }, f, true)
  }
  if (!['call','visit','dial','talk'].includes(state) && peeking(info,f)) peek(p,t,info,f)
}

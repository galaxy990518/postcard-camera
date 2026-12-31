// 千禧泡泡的相紙：珠光白底、圓角照片、相機橘色數字日期，很安靜；以及果凍貼紙和胖字的畫法。由 card.js、stickers.js 呼叫
import { rng } from '../world/util.js'

const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const ctx = (cv) => cv.getContext('2d', { willReadFrequently: true })
const TAU = Math.PI * 2

// 形狀都以原點為中心、半徑約 1
const SHAPE = {
  heart(c) { c.moveTo(0, 0.92); c.bezierCurveTo(-0.5, 0.52, -1.08, 0.12, -1.02, -0.4); c.bezierCurveTo(-0.96, -0.94, -0.28, -1.02, 0, -0.48); c.bezierCurveTo(0.28, -1.02, 0.96, -0.94, 1.02, -0.4); c.bezierCurveTo(1.08, 0.12, 0.5, 0.52, 0, 0.92) },
  star(c) { // 胖胖的圓角星星
    const p = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * TAU / 10, r = i % 2 ? 0.56 : 1.04; return [Math.cos(a) * r, Math.sin(a) * r] })
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; c.moveTo(...mid(p[9], p[0])); p.forEach((q, i) => c.quadraticCurveTo(...q, ...mid(q, p[(i + 1) % 10])))
  },
  flower(c) { for (let i = 0; i < 6; i++) { const a = i * TAU / 6 - Math.PI / 2, d = 0.56; c.moveTo(Math.cos(a) * d + 0.44, Math.sin(a) * d); c.arc(Math.cos(a) * d, Math.sin(a) * d, 0.44, 0, TAU) } c.moveTo(0.5, 0); c.arc(0, 0, 0.5, 0, TAU) },
  cloud(c) { for (const [x, y, r] of [[-0.56, 0.2, 0.42], [0.58, 0.22, 0.4], [-0.16, -0.18, 0.54], [0.36, -0.06, 0.42], [0, 0.3, 0.34]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU) } },
  moon(c) { c.arc(0, 0, 0.98, -1.05, 2.75, false); c.bezierCurveTo(-0.3, 0.72, 0.62, 0.2, 0.49, -0.85) },
  cherry(c) { for (const [x, y] of [[-0.46, 0.48], [0.5, 0.36]]) { c.moveTo(x + 0.47, y); c.arc(x, y, 0.47, 0, TAU) } },
  spark(c) { c.moveTo(0, -1); for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) c.quadraticCurveTo(0, 0, x, y) },
  butterfly(c) {
    for (const s of [-1, 1]) {
      c.moveTo(s * 0.05, -0.12); c.bezierCurveTo(s * 0.2, -0.75, s * 0.75, -1.05, s * 1.02, -0.8); c.bezierCurveTo(s * 1.22, -0.55, s * 0.95, 0.02, s * 0.12, 0.08)
      c.bezierCurveTo(s * 0.7, 0.02, s * 0.88, 0.38, s * 0.68, 0.72); c.bezierCurveTo(s * 0.48, 1, s * 0.12, 0.62, s * 0.05, 0.12); c.closePath()
    }
  },
}
const MANY = new Set(['butterfly', 'flower', 'cloud', 'cherry']) // 由好幾塊拼成的
const path = (c, k) => { c.beginPath(); SHAPE[k](c); if (!MANY.has(k)) c.closePath() }

const INNER = new Set(['flower', 'cloud']) // 重疊的圓，描邊會看到裡面的線
const TONE = {
  chrome: ['#ffffff', '#d9ebff', '#8fb8ff', '#4a49c4', '#f39be6', '#ffe6fb', '#ffffff'],
  pink: ['#fff0fb', '#ff9fdc', '#ff4fb6', '#d4128d', '#ff62c0', '#ffc4ea', '#fff2fb'],
  blue: ['#f3fdff', '#a4edff', '#3fb4ff', '#1b56e0', '#49b6ff', '#c2f3ff', '#ffffff'],
  lime: ['#fdfff0', '#e8ff9a', '#c8ff3d', '#7fcf00', '#c4ff4a', '#efffb8', '#ffffff'],
}
const STOPS = [0, 0.2, 0.44, 0.5, 0.6, 0.84, 1]

// 一張貼紙：白邊、鉻或果凍的主體、上緣反光
export function sticker(c, kind, x, y, size, tilt = 0, tone = 'chrome', edge = 0.13) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(size, size); c.lineJoin = 'round'
  if (edge) { c.save(); c.shadowColor = 'rgba(40,10,90,.42)'; c.shadowBlur = size * 0.16; c.shadowOffsetY = size * 0.07; path(c, kind); c.lineWidth = edge * 2; c.strokeStyle = c.fillStyle = '#fff'; c.stroke(); c.fill(); c.restore() }
  if (kind === 'cherry') { c.lineCap = 'round'; for (const [w, col] of [[0.13 + edge * 2, '#fff'], [0.13, '#3f9e2f']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(-0.44, 0.1); c.quadraticCurveTo(-0.32, -0.5, 0.18, -0.86); c.quadraticCurveTo(0.5, -0.4, 0.5, 0); c.stroke() } path(c, kind); c.fillStyle = '#fff'; c.lineWidth = edge * 2; c.strokeStyle = '#fff'; c.stroke() }
  const g = c.createLinearGradient(-0.35, -1, 0.35, 1); TONE[tone].forEach((v, i) => g.addColorStop(STOPS[i], v)); c.fillStyle = g; path(c, kind); c.fill()
  c.save(); path(c, kind); c.clip()
  c.lineWidth = 0.16; c.strokeStyle = tone === 'chrome' ? 'rgba(76,60,190,.5)' : 'rgba(255,255,255,.55)'; path(c, kind); if (!INNER.has(kind)) c.stroke() // 邊緣一圈，看起來有厚度
  if (kind !== 'spark') { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(-0.46, -0.5, 0.25, 0.12, -0.65, 0, TAU); c.fill(); c.beginPath(); c.arc(-0.72, -0.2, 0.06, 0, TAU); c.fill() }
  c.restore()
  if (kind === 'flower') { const m = c.createRadialGradient(-0.08, -0.1, 0.02, 0, 0, 0.34); m.addColorStop(0, '#fffde0'); m.addColorStop(0.5, '#ffe14a'); m.addColorStop(1, '#ff9d1f'); c.fillStyle = m; c.beginPath(); c.arc(0, 0, 0.32, 0, TAU); c.fill() }
  if (kind === 'butterfly') { c.strokeStyle = '#5a48c8'; c.lineWidth = 0.13; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -0.28); c.lineTo(0, 0.42); c.stroke(); c.lineWidth = 0.045; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -0.3); c.quadraticCurveTo(s * 0.08, -0.72, s * 0.28, -0.82); c.stroke() } }
  c.restore()
}
export function sparkle(c, x, y, r, color = '#fff') { c.save(); c.translate(x, y); c.scale(r, r); c.fillStyle = color; path(c, 'spark'); c.fill(); c.globalAlpha *= 0.5; c.rotate(Math.PI / 4); c.scale(0.45, 0.45); path(c, 'spark'); c.fill(); c.restore() }

// 珠光白紙：近看才有一點粉、藍、紫，不搶照片
export function paper(W, H) {
  const cv = make(W, H), c = ctx(cv), r = rng(5), g = c.createLinearGradient(0, 0, W, H); c.fillStyle = '#fffdfe'; c.fillRect(0, 0, W, H)
  ;['rgba(255,196,232,.30)', 'rgba(226,212,255,.34)', 'rgba(200,232,255,.32)', 'rgba(255,255,255,0)', 'rgba(255,210,238,.28)', 'rgba(214,214,255,.34)'].forEach((v, i, l) => g.addColorStop(i / (l.length - 1), v)); c.fillStyle = g; c.fillRect(0, 0, W, H)
  for (let i = 0; i < W * H / 5200; i++) { c.fillStyle = `hsla(${200 + r() * 140},70%,${72 + r() * 14}%,${0.12 + r() * 0.22})`; const s = 1.2 + r() * 2; c.fillRect(r() * W, r() * H, s, s) }
  return cv
}

// 相機日期：七段數字
const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abfgcd']
function digits(c, text, right, y, h) {
  const w = h * 0.52, t = h * 0.13, gap = h * 0.2, LINE = { a: [0, 0, 1, 0], b: [1, 0, 1, 0.5], c: [1, 0.5, 1, 1], d: [0, 1, 1, 1], e: [0, 0.5, 0, 1], f: [0, 0, 0, 0.5], g: [0, 0.5, 1, 0.5] }
  let x = right; c.save(); c.lineCap = 'round'; c.lineWidth = t; c.strokeStyle = '#ffb02e'; c.shadowColor = 'rgba(255,60,0,.95)'; c.shadowBlur = h * 0.34; c.transform(1, 0, -0.08, 1, 0, 0); x += y * 0.08
  for (const ch of [...text].reverse()) {
    if (ch === ' ') { x -= h * 0.42; continue }
    if (ch === "'") { x -= t; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h * 0.2); c.stroke(); x -= gap; continue }
    x -= w; const back = x; if (ch === '1') x += w * 0.06 // 「1」只有右邊一豎，左邊的空白收窄
    for (const s of SEG[ch] ?? '') { const [a, b, d, e] = LINE[s], k = 0.07; c.beginPath(); c.moveTo(x + (a + (a === d ? 0 : k)) * w, y + (b + (b === e ? 0 : k / 2)) * h); c.lineTo(x + (d - (a === d ? 0 : k)) * w, y + (e - (b === e ? 0 : k / 2)) * h); c.stroke() } x = back + (ch === '1' ? w * 0.72 : 0) - gap
  }
  c.restore()
}
export const PEN = '#6a3fd0'
export const TEXT = (f) => { const base = f.photo.y + f.photo.h; return f.narrow ? { x: 84, w: f.w - 168, y: base + 218 } : { x: 92, w: f.w - 520, y: base + 102 } }

// 照片以外、每次都一樣的東西：珠光白紙、細線、日期和一小群貼紙，中間挖空讓照片露出來
export function frame(f, date, black) {
  const cv = make(f.w, f.h), c = ctx(cv), { x, y, w, h } = f.photo, R = 40, base = y + h
  c.drawImage(paper(f.w, f.h), 0, 0)
  c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.roundRect(x, y, w, h, R); c.fill(); c.restore()
  const g = c.createLinearGradient(x, y, x + w, base); ['#cbbcf5', '#f3bfe2', '#bcdcf8', '#cbbcf5'].forEach((v, i, a) => g.addColorStop(i / (a.length - 1), v)); c.strokeStyle = g; c.lineWidth = 5; c.beginPath(); c.roundRect(x, y, w, h, R); c.stroke()
  const [Y, M, D] = date.split('.'); if (D) digits(c, `'${Y.slice(2)} ${M} ${D}`, x + w - 44, base - 84, 42)
  // 只有右下一小群：一顆愛心、一顆小星星、一行小字
  const X = f.w - 150, Yb = base + (f.narrow ? 70 : 92), k = f.narrow ? 0.8 : 1
  sticker(c, 'heart', X, Yb, 56 * k, 0.16, 'pink', 0.1); sticker(c, 'star', X - 92 * k, Yb + 20 * k, 30 * k, -0.2, 'blue', 0.12)
  c.save(); c.fillStyle = '#b7a4ea'; c.font = `25px ${black}`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.letterSpacing = '3px'; c.fillText('HELLO', X - 146 * k, Yb + 24 * k); c.restore()
  return cv
}

// 拍貼的胖字：白字、粉紫外框、外面再一圈白
export function write(c, lines, size, font, at) {
  c.save(); c.translate(at.x, at.y); c.rotate(-0.014); c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = `700 ${size}px ${font}`
  const lh = size * 1.22, each = (f) => lines.forEach((l, i) => f(l, size * 0.1, (i - (lines.length - 1) / 2) * lh))
  c.save(); c.shadowColor = 'rgba(60,10,120,.5)'; c.shadowBlur = size * 0.16; c.shadowOffsetY = size * 0.07; c.lineWidth = size * 0.42; c.strokeStyle = '#fff'; each((l, x, y) => c.strokeText(l, x, y)); c.restore()
  const g = c.createLinearGradient(0, 0, at.w, 0); g.addColorStop(0, '#ff1f9c'); g.addColorStop(0.5, '#8a3dff'); g.addColorStop(1, '#1f6bff')
  c.lineWidth = size * 0.22; c.strokeStyle = g; each((l, x, y) => c.strokeText(l, x, y)); c.lineWidth = size * 0.045; c.strokeStyle = c.fillStyle = '#fff'; each((l, x, y) => { c.fillText(l, x, y); c.strokeText(l, x, y) })
  c.restore()
}

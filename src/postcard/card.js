// 把整張明信片畫進 canvas（尺寸見 formats.js）。同步、可以一直重呼叫：不變的部分有快取，打字時只重畫文字
import '@fontsource/archivo-black/latin-400.css'
import '@fontsource/lxgw-wenkai-tc/700.css'
import { THEMES, DEFAULT_THEME } from '../themes.js'
import { rng } from '../world/util.js'
import { STAMP, SPRIG } from './art.js'
import { FORMATS, DEFAULT_FORMAT } from './formats.js'
import * as y2k from './y2k.js'

export const MAX_CHARS = 30
const KAI = '"LXGW WenKai TC", "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", "Apple Color Emoji", "Noto Color Emoji", sans-serif', BLACK = '"Archivo Black", sans-serif'
// 筆：寫字的顏色；ink：郵戳；band：郵票下緣的字
const INK = {
  orchard: { pen: '#0a2bc4', ink: '#17206b', band: '#e8590c' },
  island: { pen: '#c4085f', ink: '#0b4a63', band: '#d3064f' },
  sunset: { pen: '#4b1a9e', ink: '#35106e', band: '#1238c8' },
}
// 各個東西的位置，都從照片下緣和卡片右邊算。寫字的範圍：小花和郵戳之間；窄的卡片放到最下面一整行
function places(f) {
  const base = f.photo.y + f.photo.h, up = f.narrow ? 34 : 0
  return {
    sprig: [150, base + 46 - up], stamp: [f.w - 212, base - 38 - up], mark: [f.w - 536, base - 16 - up],
    text: f.narrow ? { x: 84, w: f.w - 168, y: base + 222 } : { x: 262, w: f.w - 824, y: base + 99 },
  }
}

const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' }) : null
const wordy = segmenter ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : null
export const chars = (s) => (segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s))
export const tidy = (s) => chars(String(s ?? '').replace(/\s+/g, ' ')).slice(0, MAX_CHARS).join('')

// 用到的字先載好；載不到也照樣畫，只是換成系統字型
export async function loadFonts(text = '') {
  const names = Object.values(THEMES).map((t) => t.name).join('')
  await Promise.allSettled([document.fonts.load(`700 60px "LXGW WenKai TC"`, `${text}${names}0123456789.年月日`), document.fonts.load('40px "Archivo Black"', 'HELLO POSTCARD 0123456789')])
}
const ready = () => document.fonts.check('40px "Archivo Black"', 'HELLO') && document.fonts.check('700 60px "LXGW WenKai TC"', '果園')

function stampShape(c, w, h) { // 四邊齒孔
  const R = 9.5, nx = Math.round(w / 29), ny = Math.round(h / 29)
  c.beginPath(); c.rect(0, 0, w, h); c.fill()
  c.globalCompositeOperation = 'destination-out'
  const hole = (x, y) => { c.beginPath(); c.arc(x, y, R, 0, 7); c.fill() }
  for (let i = 0; i <= nx; i++) { hole((w * i) / nx, 0); hole((w * i) / nx, h) }
  for (let i = 1; i < ny; i++) { hole(0, (h * i) / ny); hole(w, (h * i) / ny) }
  c.globalCompositeOperation = 'source-over'
}
function stamp(id) {
  const w = 270, h = 330, cv = make(w, h), c = cv.getContext('2d', { willReadFrequently: true })
  c.fillStyle = '#fffdf6'; stampShape(c, w, h)
  const m = 23, iw = w - m * 2, ih = h - m * 2 - 40
  c.save(); c.beginPath(); c.rect(m, m, iw, ih); c.clip(); c.translate(m, m); STAMP[id](c, iw, ih); c.restore()
  c.fillStyle = INK[id].band; c.textBaseline = 'middle'; c.font = `27px ${BLACK}`; c.textAlign = 'left'; c.fillText('HELLO', m, h - m - 15)
  c.font = `700 25px ${KAI}`; c.textAlign = 'right'; c.fillText('郵票', w - m, h - m - 16)
  return cv
}
function arc(c, text, R, mid, step, flip) { // 沿圓弧排字
  const list = chars(text); list.forEach((ch, i) => { const a = mid + (i - (list.length - 1) / 2) * step * (flip ? -1 : 1); c.save(); c.rotate(a); c.translate(0, flip ? R : -R); c.fillText(ch, 0, 0); c.restore() })
}
function postmark(id, date) {
  const w = 520, h = 210, cv = make(w, h), c = cv.getContext('2d', { willReadFrequently: true }), r = rng(77), R = 84
  c.strokeStyle = c.fillStyle = INK[id].ink; c.lineCap = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.save(); c.translate(100, 105)
  c.lineWidth = 5; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); 
  c.font = `700 24px ${KAI}`; arc(c, THEMES[id].name, R - 20, 0, 0.42); c.font = `15.5px ${BLACK}`; arc(c, 'POSTCARD', R - 20, 0, 0.255, true)
  let s = 28; do { c.font = `${s}px ${BLACK}`; s-- } while (c.measureText(date).width > (R - 8) * 2 - 8 && s > 10)
  c.clearRect(-R + 6, -19, R * 2 - 12, 38); c.fillText(date, 0, 1)
  c.lineWidth = 3; for (const y of [-24, 24]) { c.beginPath(); c.moveTo(-R + 14, y); c.lineTo(R - 14, y); c.stroke() }
  c.restore()
  c.lineWidth = 5 // 波浪
  for (let k = 0; k < 5; k++) { c.beginPath(); for (let x = 0; x <= 286; x += 6) c.lineTo(196 + x, 49 + k * 27 + Math.sin(x / 25) * 8); c.stroke() }
  c.globalCompositeOperation = 'destination-out' // 蓋章不均勻的小斑點
  for (let i = 0; i < 900; i++) { c.globalAlpha = 0.25 + r() * 0.5; c.beginPath(); c.arc(r() * w, r() * h, 0.6 + r() * 1.5, 0, 7); c.fill() }
  return cv
}

const cache = new Map()
function keep(key, f) { if (!cache.has(key)) { if (cache.size > 12) cache.delete(cache.keys().next().value); cache.set(key, f()) } return cache.get(key) }

const paper = (W, H) => {
  const cv = make(W, H), c = cv.getContext('2d', { willReadFrequently: true }), r = rng(1); c.fillStyle = '#fffdf8'; c.fillRect(0, 0, W, H)
  for (let i = 0; i < W * H / 935; i++) { c.fillStyle = r() > 0.5 ? 'rgba(120,90,50,.045)' : 'rgba(255,255,255,.7)'; c.fillRect(r() * W, r() * H, 1 + r() * 5, 1 + r() * 1.4) } // 很淡的紙纖維
  return cv
}

let shot = { photo: null, key: '', cv: null }
function photoLayer(photo, crop, PW, PH) {
  const w = photo.naturalWidth || photo.videoWidth || photo.width, h = photo.naturalHeight || photo.videoHeight || photo.height, k = crop ?? { x: 0, y: 0, w: 1, h: 1 }
  const key = [k.x, k.y, k.w, k.h, PW, PH].join()
  if (shot.photo?.deref() === photo && shot.key === key) return shot.cv
  const cv = shot.cv ?? make(PW, PH); if (cv.width !== PW || cv.height !== PH) { cv.width = PW; cv.height = PH } const c = cv.getContext('2d', { willReadFrequently: true }); c.clearRect(0, 0, PW, PH)
  // 沒有給裁切、比例又不同時，取中間填滿，不拉扁
  let sx = k.x * w, sy = k.y * h, sw = k.w * w, sh = k.h * h; const a = PW / PH
  if (sw / sh > a * 1.01) { sx += (sw - sh * a) / 2; sw = sh * a } else if (sw / sh < a * 0.99) { sy += (sh - sw / a) / 2; sh = sw / a }
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(photo, sx, sy, sw, sh, 0, 0, PW, PH)
  shot = { photo: new WeakRef(photo), key, cv }
  return cv
}
export function releasePhoto() { shot = { photo: null, key: '', cv: null } }

// 一行放得下就一行（可縮小），不然找最平均、又不會把英文單字或標點拆壞的地方換行
function layout(c, text, TEXT) {
  const width = (s, size) => { c.font = `700 ${size}px ${KAI}`; return c.measureText(s).width }
  const w88 = width(text, 88); if (w88 <= TEXT.w) return { size: 88, lines: [text] }
  const one = Math.floor((88 * TEXT.w) / w88); if (one >= 64) return { size: one, lines: [text] }
  const list = chars(text), starts = new Set(wordy ? Array.from(wordy.segment(text), (x) => x.index) : []); let best = null // starts：詞的開頭
  for (let i = 1; i < list.length; i++) {
    const a = list.slice(0, i).join('').trimEnd(), b = list.slice(i).join('').trimStart(); if (!a || !b) continue
    const inWord = /[\p{Script=Latin}\d'’\-]$/u.test(list[i - 1]) && /^[\p{Script=Latin}\d'’\-]/u.test(list[i]), hang = /^[，。、？！；：」』）》…,.?!;:)\]~～]/.test(b) || /[「『（《(\[]$/.test(a)
    const cost = Math.max(width(a, 66), width(b, 66)) + (inWord ? 900 : 0) + (hang ? 500 : 0) + (starts.size && !starts.has(list.slice(0, i).join('').length) ? 110 : 0) - (/[，。、？！；：…,.?!;: ]$/.test(list.slice(0, i).join('')) ? 90 : 0)
    if (!best || cost < best.cost) best = { cost, lines: [a, b] }
  }
  if (!best) return { size: one, lines: [text] }
  const wide = Math.max(...best.lines.map((l) => width(l, 66)))
  return { size: Math.min(66, Math.floor((66 * TEXT.w) / wide)), lines: best.lines }
}

const pad = (n) => String(n).padStart(2, '0')
const day = (d) => (d instanceof Date ? `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}` : String(d ?? ''))

// 千禧泡泡：照片墊在下面，亮框和貼紙蓋上去
function drawY2K(c, canvas, f, { photo, crop, message, when }) {
  const { x, y, w, h } = f.photo; c.fillStyle = '#b487ff'; c.fillRect(0, 0, f.w, f.h)
  if (photo) c.drawImage(photoLayer(photo, crop, w, h), x, y)
  else { const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#2f6bff'); g.addColorStop(0.5, '#6fe3ff'); g.addColorStop(1, '#ff7fd0'); c.fillStyle = g; c.fillRect(x, y, w, h) }
  c.drawImage(keep(`y2k|${f.id}|${when}|${ready()}`, () => y2k.frame(f, when, BLACK)), 0, 0)
  const text = tidy(message).trim(); if (text) { const at = y2k.TEXT(f), { size, lines } = layout(c, text, at), lh = size * 1.2; c.save(); c.translate(at.x, at.y); c.rotate(-0.01); c.fillStyle = y2k.PEN; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `700 ${size}px ${KAI}`; lines.forEach((l, i) => c.fillText(l, 0, (i - (lines.length - 1) / 2) * lh)); c.restore() }
  return canvas
}

export function drawPostcard(canvas, { photo = null, crop = null, theme = DEFAULT_THEME, message = '', date = '', format = DEFAULT_FORMAT } = {}) {
  const id = THEMES[theme] ? theme : DEFAULT_THEME, k = `${id}|${ready()}`, when = day(date)
  const f = FORMATS[format] ?? FORMATS[DEFAULT_FORMAT], { x: PX, y: PY, w: PW, h: PH } = f.photo, at = places(f), TEXT = at.text
  if (canvas.width !== f.w) canvas.width = f.w
  if (canvas.height !== f.h) canvas.height = f.h
  const c = canvas.getContext('2d', { willReadFrequently: true }); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
  if (id === 'y2k') return drawY2K(c, canvas, f, { photo, crop, message, when })
  c.drawImage(keep(`paper|${f.id}`, () => paper(f.w, f.h)), 0, 0)
  if (photo) c.drawImage(photoLayer(photo, crop, PW, PH), PX, PY)
  else { const g = c.createLinearGradient(PX, PY, PX + PW, PY + PH); g.addColorStop(0, THEMES[id].swatch); g.addColorStop(1, THEMES[id].button); c.fillStyle = g; c.fillRect(PX, PY, PW, PH) }
  c.strokeStyle = 'rgba(60,40,20,.16)'; c.lineWidth = 2; c.strokeRect(PX, PY, PW, PH) // 很亮的照片才和白邊分得開

  // 左下小花
  c.save(); c.translate(...at.sprig); c.shadowColor = 'rgba(30,15,0,.3)'; c.shadowBlur = 16; c.shadowOffsetY = 6; c.drawImage(keep(`sprig|${id}`, () => { const v = make(360, 300), x = v.getContext('2d', { willReadFrequently: true }); x.translate(150, 150); SPRIG[id](x, 88); return v }), -150, -150); c.restore()
  // 郵票
  c.save(); c.translate(...at.stamp); c.rotate(0.07); c.shadowColor = 'rgba(30,15,0,.34)'; c.shadowBlur = 20; c.shadowOffsetY = 7; c.drawImage(keep(`stamp|${k}`, () => stamp(id)), -135, -165); c.restore()
  // 郵戳：圓圈落在白邊上，日期不管照片多暗都讀得到；波浪蓋過郵票下半
  c.save(); c.translate(...at.mark); c.rotate(-0.035); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.88; c.drawImage(keep(`mark|${k}|${when}`, () => postmark(id, when)), 0, 0); c.restore()

  const text = tidy(message).trim()
  if (text) {
    const { size, lines } = layout(c, text, TEXT)
    c.save(); c.translate(TEXT.x, TEXT.y); c.rotate(-0.012); c.fillStyle = INK[id].pen; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `700 ${size}px ${KAI}`
    const lh = size * 1.2; lines.forEach((l, i) => c.fillText(l, 0, (i - (lines.length - 1) / 2) * lh)); c.restore()
  }
  return canvas
}

// 貼紙：內建的清單、自己上傳的圖檔（只存在這台裝置的瀏覽器）、把貼紙畫到明信片上
// 一張貼好的貼紙：{ id, x, y, size, rot, edge }。x、y 是佔卡片寬高的比例，size 是寬度佔卡片短邊的比例
import { rng } from '../world/util.js'
import * as art from './art.js'
import { sticker, write } from './y2k.js'

const FONT = '"Archivo Black", "LXGW WenKai TC", "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif'
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
const ctx = (cv) => cv.getContext('2d', { willReadFrequently: true })

const glossy = (kind, tone) => (px) => { const cv = make(px, px); sticker(ctx(cv), kind, px / 2, px / 2, px * (kind === 'butterfly' ? 0.385 : 0.41), 0, tone, 0.12); return cv }
const drawn = (f) => (px) => { const cv = make(px, px), c = ctx(cv); c.translate(px / 2, px / 2); f(c, px * 0.4, rng(8)); return outline(cv, px * 0.028) }
const words = (text) => (px) => {
  const size = px * Math.min(0.42, 0.86 / Math.max(1, [...text].reduce((n, ch) => n + (ch.charCodeAt(0) < 256 ? 0.72 : 1), 0))), cv = make(px, size * 1.75); let c = ctx(cv); c.font = `700 ${size}px ${FONT}`
  const w = c.measureText(text).width; cv.width = Math.round(w + size * 0.62); c = ctx(cv); write(c, [text], size, FONT, { x: size * 0.2, y: cv.height / 2, w }); return cv
}
const BUILT = [
  ['heart-pink', '粉紅愛心', glossy('heart', 'pink')], ['butterfly-blue', '藍蝴蝶', glossy('butterfly', 'blue')], ['star-lime', '萊姆星星', glossy('star', 'lime')], ['w-cute', '好可愛', words('好可愛')],
  ['heart-chrome', '鉻愛心', glossy('heart', 'chrome')], ['flower-pink', '粉紅小花', glossy('flower', 'pink')], ['hibiscus', '扶桑花', drawn((c, s, r) => { art.leaf(c, 0, 0, s, s * 0.5, -0.4); art.leaf(c, 0, 0, s, s * 0.5, 2.7); art.hibiscus(c, 0, 0, s * 0.92, 0.3, r) })], ['w-hello', 'HELLO', words('HELLO')],
  ['star-chrome', '鉻星星', glossy('star', 'chrome')], ['cherry', '櫻桃', glossy('cherry', 'pink')], ['butterfly-pink', '粉紅蝴蝶', glossy('butterfly', 'pink')], ['w-happy', '超開心', words('超開心！')],
  ['orange', '橘子', drawn((c, s, r) => { art.leaf(c, s * 0.1, -s * 0.6, s * 0.72, s * 0.36, -0.5); art.orange(c, 0, s * 0.12, s * 0.8, r) })], ['cloud-blue', '藍雲', glossy('cloud', 'blue')], ['moon-lime', '月亮', glossy('moon', 'lime')], ['w-miss', '想你', words('想你')],
  ['blossom', '小白花', drawn((c, s, r) => { art.leaf(c, 0, 0, s, s * 0.44, 2.4); art.leaf(c, 0, 0, s, s * 0.44, -0.6); art.blossom(c, 0, 0, s * 0.9, 0.2, r) })], ['heart-blue', '藍愛心', glossy('heart', 'blue')], ['flower-chrome', '鉻小花', glossy('flower', 'chrome')], ['w-love', 'LOVE', words('LOVE')],
  ['lemon', '檸檬', drawn((c, s) => art.lemon(c, 0, 0, s * 0.86, 0.2))], ['poppy', '藍罌粟', drawn((c, s, r) => art.poppy(c, 0, 0, s * 0.92, 0.2, r))], ['butterfly-chrome', '鉻蝴蝶', glossy('butterfly', 'chrome')], ['w-bff', 'BFF', words('BFF')],
  ['star-blue', '藍星星', glossy('star', 'blue')], ['spark', '閃光', glossy('spark', 'chrome')], ['cloud-pink', '粉紅雲', glossy('cloud', 'pink')], ['w-bday', '生日快樂', words('生日快樂')],
].map(([id, name, draw]) => ({ id, name, draw, word: id.startsWith('w-') }))
export const LIBRARY = BUILT.map(({ id, name, word }) => ({ id, name, word }))
export const WORDS = 'HELLO LOVE BFF 好可愛超開心！想你生日快樂'

// 貼紙的白邊：沿著形狀往外推一圈
export function outline(cv, px) {
  const out = make(cv.width + px * 2, cv.height + px * 2), c = ctx(out), n = 28
  for (let i = 0; i < n; i++) c.drawImage(cv, px + Math.cos(i / n * Math.PI * 2) * px, px + Math.sin(i / n * Math.PI * 2) * px)
  c.globalCompositeOperation = 'source-in'; c.fillStyle = '#fff'; c.fillRect(0, 0, out.width, out.height); c.globalCompositeOperation = 'source-over'
  c.drawImage(cv, px, px); return out
}

// ---- 自己上傳的 ----
const mine = new Map() // id → { raw, edged }
const MAX_MINE = 40, SIDE = 900
let db = null
const ask = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const store = async (kind) => {
  db ??= new Promise((ok, no) => { const r = indexedDB.open('postcard-stickers', 1); r.onupgradeneeded = () => r.result.createObjectStore('mine', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); setTimeout(() => no(new Error('太久')), 4000) })
  return (await db).transaction('mine', kind).objectStore('mine')
}
async function decode(blob) {
  const url = URL.createObjectURL(blob)
  try { const i = new Image(); i.src = url; await i.decode(); const w = i.naturalWidth || 600, h = i.naturalHeight || 600, k = Math.min(1, SIDE / Math.max(w, h)) * (blob.type.includes('svg') ? SIDE / Math.max(w, h) / Math.min(1, SIDE / Math.max(w, h)) : 1); const cv = make(w * k, h * k), c = ctx(cv); c.imageSmoothingQuality = 'high'; c.drawImage(i, 0, 0, cv.width, cv.height); return cv } finally { URL.revokeObjectURL(url) }
}
// 去背圖把四周的空白裁掉；沒有去背的照片切成圓角
function trim(cv) {
  const { width: w, height: h } = cv, d = ctx(cv).getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1, clear = 0
  for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (d[i] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } else clear++
  if (x1 < 0) throw new Error('整張都是透明的')
  const tw = x1 - x0 + 1, th = y1 - y0 + 1, out = make(tw, th), c = ctx(out)
  if (clear < w * h * 0.005) { c.beginPath(); c.roundRect(0, 0, tw, th, Math.min(tw, th) * 0.09); c.clip() }
  c.drawImage(cv, -x0, -y0); return out
}
const learn = (id, raw) => mine.set(id, { raw, edged: outline(raw, Math.max(4, Math.max(raw.width, raw.height) * 0.028)) })
export async function loadMine() {
  try { const all = await ask((await store('readonly')).getAll()); for (const s of all.sort((a, b) => a.at - b.at)) if (!mine.has(s.id)) learn(s.id, await decode(s.blob)) } catch { /* 存不了就只用當次的 */ }
  return listMine()
}
export const listMine = () => [...mine.keys()].reverse()
export async function addMine(file) {
  if (file.size > 30e6) throw new Error('太大')
  const raw = trim(await decode(file)), id = `my-${Date.now()}-${mine.size}`; learn(id, raw)
  const blob = await new Promise((ok) => raw.toBlob(ok, 'image/png'))
  try { (await store('readwrite')).put({ id, blob, at: Date.now() }); const old = listMine().slice(MAX_MINE); for (const o of old) (await store('readwrite')).delete(o) } catch { /* 當次仍可用 */ }
  return id
}
// 從「我的」拿掉；已經貼在這張明信片上的不受影響，所以圖留在記憶體
const hidden = new Set()
export async function removeMine(id) { hidden.add(id); try { (await store('readwrite')).delete(id) } catch { /* 沒存過 */ } }
export const isHidden = (id) => hidden.has(id)

// ---- 拿圖、畫上去 ----
const cache = new Map()
export function sprite(id, edge = true, px = 800) {
  const m = mine.get(id); if (m) return edge ? m.edged : m.raw
  const key = `${id}|${px}`; if (!cache.has(key)) { const b = BUILT.find((s) => s.id === id); if (!b) return null; cache.set(key, b.draw(px)) }
  return cache.get(key)
}
export const forgetWords = () => { for (const k of cache.keys()) if (k.startsWith('w-')) cache.delete(k) } // 字型載好後重畫
export function drawStickers(canvas, list) {
  const c = canvas.getContext('2d', { willReadFrequently: true }), side = Math.min(canvas.width, canvas.height); c.imageSmoothingQuality = 'high'
  for (const s of list) {
    const img = sprite(s.id, s.edge); if (!img) continue
    const w = s.size * side, h = w * img.height / img.width
    c.save(); c.translate(s.x * canvas.width, s.y * canvas.height); c.rotate(s.rot); c.shadowColor = 'rgba(30,8,70,.32)'; c.shadowBlur = side * 0.01; c.shadowOffsetY = side * 0.005; c.drawImage(img, -w / 2, -h / 2, w, h); c.restore()
  }
}

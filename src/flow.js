// 拍照流程，由「總管」分頁維護：home → frame（取景）→ print（印出）→ result（寫字、存檔）
// 運鏡全用 update(dt) 推進，不用 setTimeout，截圖才會每次一樣。
import * as THREE from 'three'
import { createAlbum } from './postcard/album.js'
import { FORMATS, DEFAULT_FORMAT, suit } from './postcard/formats.js'
import { drawPostcard, drawStickers, createDecorator, loadFonts, createPostcardUI } from './postcard/index.js'

const TAU = Math.PI * 2
// 位置、旋轉、縮放；背面是 yaw = π，印出時繼續往同方向轉回正面
const POSES = {
  wide: { frame: [1.72, 0, 0, 0.05, Math.PI + 0.1, 0, 0.98], print: [0.9, -1.15, 0, 0.32, TAU - 0.25, -0.04, 0.85], result: [1.5, -2.3, -0.6, 0.3, TAU - 0.3, -0.06, 0.85], card: [1.25, 0.12, 2.2, -0.03, -0.1, 0.045, 1.85] },
  tall: { frame: [0.12, 1.75, 0, 0.05, Math.PI + 0.04, 0, 0.98], print: [0, -0.9, 0, 0.32, TAU - 0.22, -0.04, 0.8], result: [0, -6.2, -0.6, 0.3, TAU - 0.3, -0.06, 0.8], card: [0, 1.75, 2, -0.02, -0.06, 0.03, 2.1] },
}
const MAX_SIDE = 3000

export function createFlow({ scene, eye, cam, plants, world, theme, onDrop }) {
  let mode = 'home', photo = null, message = '', job = 0, age = 9
  let format = DEFAULT_FORMAT, chosen = false // chosen：使用者自己選過尺寸，換照片時就不自動改
  const canvas = document.createElement('canvas'), cur = [0, 0, 0, 0, 0, 0, 1]
  const card = { on: false, cur: null, parent: null, t: 0 }
  const waits = [], wait = (s) => new Promise((ok) => waits.push({ s, ok }))
  const flash = document.createElement('div')
  Object.assign(flash.style, { position: 'fixed', inset: 0, background: '#fff', opacity: 0, pointerEvents: 'none', zIndex: 5 }); document.body.append(flash)
  let white = 0

  const picker = Object.assign(document.createElement('input'), { type: 'file', id: 'photo', accept: 'image/*', hidden: true }); document.body.append(picker)
  picker.addEventListener('change', () => { const f = picker.files[0]; picker.value = ''; if (f) open(f) })
  const pick = () => picker.click()

  const ui = createPostcardUI({
    onZoom: (v) => cam.setZoom?.(v), onFormat: (id) => { chosen = true; setFormat(id) }, onShoot: shoot, onRepick: pick, onHome: () => go('home'),
    onMessage: (t) => { message = t; redraw(true) }, onSave: save, onDecorate: decorate, onAgain: () => go('frame'),
  })
  function setFormat(id) { if (!FORMATS[id]) return; format = id; ui.setFormat?.(id); cam.setRatio?.(FORMATS[id].ratio) }
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}` }
  let covered = false
  const album = createAlbum({ onOpen: () => { covered = true }, onClose: () => { covered = false } })
  // 印好就先收進相簿，改字後重存同一張
  let keepTimer = 0
  async function keep() {
    clearTimeout(keepTimer); if (!shot || !shot.printed) return
    const s = shot, info = { id: s.id, theme: theme(), message, date: s.date }
    try { const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png')); if (blob) await album.add({ ...info, blob }) } catch (e) { console.warn('相簿沒存成功', e) }
  }
  const keepSoon = () => { clearTimeout(keepTimer); keepTimer = setTimeout(keep, 900) }
  let shot = null // 按下快門那一刻的構圖和日期
  let stickers = []
  const plain = (to) => drawPostcard(to, { photo, crop: shot.crop, theme: theme(), message, date: shot.date, format: shot.format })
  const paint = () => { plain(canvas); if (stickers.length) drawStickers(canvas, stickers) }
  const decorator = createDecorator({ loadFonts, onOpen: () => { covered = true }, onClose: () => { covered = false; redraw(false) } })
  function decorate() { if (mode === 'result' && shot) { const c = document.createElement('canvas'); plain(c); decorator.open(c, stickers) } }
  async function redraw(fonts) { if (!shot) return; paint(); cam.refreshCard?.(); if (fonts) { const m = message; await loadFonts(m); if (m === message && shot) { paint(); cam.refreshCard?.() } } if (mode === 'result') keepSoon() }

  async function open(file) {
    const id = ++job; ui.busy?.(true)
    try {
      let b = await createImageBitmap(file, { imageOrientation: 'from-image' })
      const k = MAX_SIDE / Math.max(b.width, b.height)
      if (k < 1) { const s = await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: 'high' }); b.close(); b = s }
      if (id !== job) return b.close()
      if (!chosen) setFormat(suit(b.width, b.height)); cam.setViewfinder?.(b); photo?.close?.(); photo = b; shot = null; cam.setZoom?.(1); ui.setZoom?.(1); ui.busy?.(false); go('frame')
    } catch { if (id === job) ui.error?.('這張照片打不開，換一張 JPG 或 PNG 試試') } finally { if (id === job) ui.busy?.(false) }
  }

  function dropCard() {
    if (!card.on) return
    card.on = false; card.parent.add(cam.card); cam.card.scale.setScalar(1); cam.card.rotation.set(0, 0, 0); cam.resetCard?.()
  }
  function go(next) {
    if (next === 'frame' && !photo) return pick()
    if (mode === 'result' && next !== 'result') keep()
    if (next === 'home' || next === 'frame') { dropCard(); job++ }
    // 轉過一整圈的角度收回來，才不會倒著多轉一圈
    if (next === 'home' && cur[4] > Math.PI * 1.5) cur[4] -= TAU
    if (next === 'frame') { cur[4] = ((cur[4] % TAU) + TAU) % TAU; if (cur[4] > Math.PI * 1.75) cur[4] -= TAU }
    if (next === 'home' && photo) { cam.setViewfinder?.(null); photo.close?.(); photo = shot = null; chosen = false }
    mode = next; age = 0
    cam.setMode?.(next); world.setMode?.(next); ui.setMode?.(next); album.setMode?.(next)
  }

  async function shoot() {
    if (mode !== 'frame' || !photo) return
    const id = ++job
    shot = { id: `${Date.now()}`, crop: cam.getCrop?.() ?? { x: 0, y: 0, w: 1, h: 1 }, date: today(), format }; stickers = []
    white = 1; cam.pressShutter(); go('print')
    await Promise.all([loadFonts(message + shot.date), wait(1.35)]); if (id !== job) return
    paint(); plants.burst?.()
    await (cam.print?.(canvas) ?? wait(2.2)); if (id !== job) return
    await wait(0.35); if (id !== job) return
    if (cam.card) { card.parent = cam.card.parent; scene.attach(cam.card); const c = cam.card; card.cur = [...c.position.toArray(), c.rotation.x, c.rotation.y, c.rotation.z, c.scale.x]; card.on = true; card.t = 0 }
    shot.printed = true; go('result'); keep()
  }

  async function save() {
    if (!shot) return
    ui.busy?.(true)
    try {
      await loadFonts(message + shot.date); paint(); cam.refreshCard?.()
      const blob = await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('toBlob'))), 'image/png'))
      const name = `postcard-${shot.date.replaceAll('.', '')}.png`, file = new File([blob], name, { type: 'image/png' })
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return } catch (e) { if (e.name === 'AbortError') return }
      }
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    } catch { ui.error?.('存檔沒有成功，再按一次試試') } finally { ui.busy?.(false) }
  }

  // 直接把照片拖進網頁也可以
  addEventListener('dragover', (e) => e.preventDefault())
  addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f && !onDrop?.(f) && mode !== 'print') open(f) })
  cam.onShutter = shoot; cam.onZoom = (v) => ui.setZoom?.(v)

  // 明信片放大到剛好：橫式放右邊，直式放在面板上方
  function cardPose(tall) {
    const g = POSES[tall ? 'tall' : 'wide'].card.slice(), s = cam.cardSize ?? { w: 1.55, h: 1.1625 }
    const half = Math.tan(THREE.MathUtils.degToRad(eye.fov / 2)) * (eye.position.z - g[2]), wide = half * eye.aspect
    if (!tall) { g[6] = Math.min(2.87 / s.w, (s.w / s.h > 0.9 ? 2.5 : 2.72) / s.h); if (s.h * g[6] > 2.3) { g[0] -= 0.2; g[1] = -0.02 } return g }
    const px = innerHeight / 2, y = (v) => (1 - v / px) * half, hi = y(74), lo = y((ui.top?.() || innerHeight * 0.6) - 16)
    g[6] = Math.min((wide * 1.76) / s.w, ((hi - lo) * 0.97) / s.h, 4.4 / s.h); g[1] = Math.max((hi + lo) / 2, hi - 0.1 - s.h * g[6] / 2 - 0.5)
    return g
  }
  const chase = (a, b, k) => { for (let i = 0; i < 7; i++) a[i] += (b[i] - a[i]) * k }
  return {
    cancel() { job++; ui.busy?.(false) }, // 照片讀到一半就切去手機：這張不要了
    pick, open, shoot, save, go, get mode() { return mode }, get canvas() { return canvas },
    get covered() { return covered }, photos: (n) => album.photos?.(n) ?? Promise.resolve([]),
    // 開場：從下方轉著飛進來
    intro() { cur.splice(0, 7, 0.6, -5.2, -1.5, 0.9, -0.42 - Math.PI * 1.6, 0.35, 0.55); age = 0 },
    setFormat, get format() { return format },
    say(t) { message = t; return redraw(true) },
    setTheme(id) { ui.setTheme?.(id); album.setTheme?.(id); decorator.setTheme(id); redraw(false) },
    // home 是首頁這一格該有的姿勢；其他模式用 POSES
    update(rig, home, ndc, dt, time) {
      for (let i = waits.length; i--;) if ((waits[i].s -= dt) <= 0) waits.splice(i, 1)[0].ok()
      age += dt; white *= Math.exp(-dt * 5); flash.style.opacity = white < 0.01 ? 0 : white
      const set = POSES[eye.aspect < 1 ? 'tall' : 'wide']
      if (mode === 'home' && age > 2) for (let i = 0; i < 7; i++) cur[i] = home[i]
      else {
        const goal = mode === 'home' ? home : set[mode].slice()
        if (mode !== 'home') goal[1] += Math.sin(time * 1.1) * 0.02
        chase(cur, goal, 1 - Math.exp(-dt * Math.min(1, age / 0.35) * (mode === 'home' ? 3.2 + age * 2 : 4.2)))
      }
      rig.position.set(cur[0], cur[1], cur[2]); rig.rotation.set(cur[3], cur[4], cur[5]); rig.scale.setScalar(cur[6])
      if (card.on) {
        card.t += dt; const g = cardPose(eye.aspect < 1), seen = Math.abs(ndc.x) <= 1
        g[1] += Math.sin(time * 1.3) * 0.025; g[3] += Math.sin(time * 0.9) * 0.02 - (seen ? ndc.y * 0.1 : 0); g[4] += Math.sin(time * 0.7) * 0.05 + (seen ? ndc.x * 0.16 : 0)
        chase(card.cur, g, 1 - Math.exp(-dt * Math.min(1, card.t / 0.5) * 4.5))
        const c = card.cur; cam.card.position.set(c[0], c[1], c[2]); cam.card.rotation.set(c[3], c[4], c[5]); cam.card.scale.setScalar(c[6])
      }
    },
  }
}

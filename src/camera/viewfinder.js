// 取景畫面：蓋在螢幕玻璃上的一片，不受光、不做 tone mapping，顏色和原圖一樣
import * as THREE from 'three'
import { pad, clamp, move, toBack } from './geo.js'
import { SCREEN } from './body.js'

export const VIEW_Z = -0.552 // 比螢幕玻璃最鼓的地方再前面一點
const W = 1024, H = Math.round(W * SCREEN.h / SCREEN.w), A = SCREEN.w / SCREEN.h, MAX = 4

// 只放細的四角框和中央小對焦框
function overlay(c) {
  c.save(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round'; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 6
  const line = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke() }
  const corners = (x0, y0, x1, y1, l) => { line(x0, y0 + l, x0, y0, x0 + l, y0); line(x1 - l, y0, x1, y0, x1, y0 + l); line(x1, y1 - l, x1, y1, x1 - l, y1); line(x0 + l, y1, x0, y1, x0, y1 - l) }
  corners(44, 44, W - 44, H - 44, 62)
  c.lineWidth = 3; corners(W / 2 - 58, H / 2 - 40, W / 2 + 58, H / 2 + 40, 20)
  c.restore()
}

export function createViewfinder(renderer, parent) {
  const canvas = globalThis.document?.createElement('canvas') ?? { width: W, height: H } // 在 node 裡跑邏輯測試時沒有畫布
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext?.('2d'); if (ctx) ctx.imageSmoothingQuality = 'high'
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = renderer?.capabilities.getMaxAnisotropy() ?? 8
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
  const geo = move(toBack(pad(SCREEN.w, SCREEN.h, SCREEN.r, () => 0, 2, 40)), SCREEN.x, SCREEN.y, VIEW_Z)
  const mesh = new THREE.Mesh(geo, material); mesh.visible = false; parent.add(mesh)

  let image = null, active = false, zoom = 1, cx = 0.5, cy = 0.5, dirty = false, lit = 0
  // 裁切範圍（相對原圖 0～1）：填滿螢幕比例後再除以倍率，中心夾住不讓它露白
  function crop() {
    if (!image) return { x: 0, y: 0, w: 1, h: 1 }
    const a = image.width / image.height, w = Math.min(1, A / a) / zoom, h = Math.min(1, a / A) / zoom
    cx = clamp(cx, w / 2, 1 - w / 2); cy = clamp(cy, h / 2, 1 - h / 2)
    return { x: cx - w / 2, y: cy - h / 2, w, h }
  }
  function draw() {
    dirty = false; if (!active || !ctx) return
    const k = crop(), iw = image.width, ih = image.height
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H)
    ctx.drawImage(image, k.x * iw, k.y * ih, k.w * iw, k.h * ih, 0, 0, W, H)
    overlay(ctx); texture.needsUpdate = true
  }
  // 回傳倍率的變化量（以「1～4 倍的比例尺」0～1 計），轉輪要跟著轉
  function setZoom(z) {
    const next = clamp(Number(z) || 1, 1, MAX), d = Math.log(next / zoom) / Math.log(MAX)
    if (next !== zoom) { zoom = next; crop(); dirty = true }
    return d
  }
  return {
    get active() { return active },
    hide(away) { mesh.visible = active && !away },
    getCrop: crop, getZoom: () => zoom, setZoom,
    zoomBy(t) { return setZoom(zoom * MAX ** t) !== 0 },
    // du、dv：手指在螢幕上移動了螢幕寬、高的幾分之幾（右、下為正）
    pan(du, dv) { const k = crop(); cx -= du * k.w; cy -= dv * k.h; crop(); dirty = true },
    set(next) {
      if (!next) { active = false; mesh.visible = false; return } // 保留 image，關掉後 getCrop 還是對的
      image = next; active = true; zoom = 1; cx = cy = 0.5; lit = 0; material.color.setScalar(0); mesh.visible = true; draw()
    },
    update(dt) {
      if (!active) return
      if (lit < 1) { lit = Math.min(1, lit + dt * 6); material.color.setScalar(lit) }
      if (dirty) draw()
    },
    dispose() { geo.dispose(); material.dispose(); texture.dispose() },
  }
}

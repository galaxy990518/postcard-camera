// 程式算的貼圖：拉絲、閃光燈菱格、編織繩、橘子皮、檸檬片
import * as THREE from 'three'
import { rng, clamp, smooth, lerp } from './geo.js'

function tex(data, w, h, { srgb = false, repeat = [1, 1], aniso = 8, clampEdge = false } = {}) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat)
  t.wrapS = t.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
  t.repeat.set(...repeat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}
// 高度圖轉法線圖（四邊可接）
function normalTex(w, h, height, k, opts) {
  const H = new Float32Array(w * h), d = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = height(x / w, y / h, x, y)
  const at = (x, y) => H[((y + h) % h) * w + (x + w) % w]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * k, ny = (at(x, y - 1) - at(x, y + 1)) * k, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4
    d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255
  }
  return tex(d, w, h, opts)
}

// 拉絲：沿 u 長、沿 v 細
export function brushed() {
  const r = rng(7), W = 256, H = 512, h = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    const base = r()
    for (let s = 0; s < 3; s++) { const x0 = r() * W | 0, len = 60 + r() * 190 | 0, a = (r() - 0.5) * 0.9; for (let x = 0; x < len; x++) h[y * W + (x0 + x) % W] += a * Math.sin(x / len * Math.PI) }
    for (let x = 0; x < W; x++) h[y * W + x] += base
  }
  const normal = normalTex(W, H, (u, v, x, y) => h[y * W + x], 0.55)
  const d = new Uint8Array(W * H * 4)
  for (let i = 0; i < W * H; i++) { const g = clamp(0.74 + h[i] * 0.22) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g; d[i * 4 + 3] = 255 }
  return { normal, rough: tex(d, W, H) }
}

// 閃光燈：菱格透鏡
export const prism = () => normalTex(128, 128, (u, v) => { const f = (t) => Math.abs(((t % 1) + 1) % 1 - 0.5) * 2; return Math.min(f(u + v), f(u - v)) * 1 }, 14, { repeat: [9, 6] })
// 閃光燈的燈管亮光
export function flashGlow() {
  const W = 256, H = 160, d = new Uint8Array(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W * 2 - 1, v = y / H * 2 - 1, i = (y * W + x) * 4
    const tube = Math.exp(-((v / 0.2) ** 2)) * smooth(0.92, 0.62, Math.abs(u)), halo = Math.exp(-(u * u * 1.3 + v * v * 2.2)), ribs = 0.86 + 0.14 * Math.sin(v * 40)
    const g = clamp((0.16 + 0.5 * halo) * ribs + tube)
    d[i] = 255 * g; d[i + 1] = 255 * g * lerp(0.84, 0.97, tube); d[i + 2] = 255 * g * lerp(0.62, 0.86, tube); d[i + 3] = 255
  }
  return tex(d, W, H, { srgb: true, clampEdge: true })
}

// 編織：繞一圈 12 股，二上二下。a、b 是兩個斜向
export function braidAt(u, v) {
  const m = (x, n) => ((x % n) + n) % n
  const a = u * 12 + v * 4, b = u * 12 - v * 4, i = Math.floor(a), j = Math.floor(b), overA = m(i + j, 4) < 2
  const across = overA ? a - i : b - j, along = (overA ? m(i + b, 4) : m(a + j, 4) - 2) / 2
  const h = Math.pow(Math.sin(Math.PI * across), 0.6) * (0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(along))), 0.5))
  return { h, second: overA ? m(i, 4) === 0 : m(j, 2) === 0, across, along }
}
export function braid() {
  const W = 512, H = 256, shade = new Float32Array(W * H), pick = new Uint8Array(W * H), data = new Uint8Array(W * H * 4), hgt = new Float32Array(W * H)
  const r = rng(3)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const b = braidAt(x / W, y / H), k = y * W + x, yarn = Math.sin((b.across * 5 + b.along * 1.6) * Math.PI * 2)
    hgt[k] = b.h + yarn * 0.05; pick[k] = b.second ? 1 : 0
    shade[k] = (0.3 + 0.7 * smooth(0.05, 0.75, b.h)) * (0.95 + 0.05 * yarn) * (0.96 + r() * 0.08)
  }
  const map = tex(data, W, H, { srgb: true }), normal = normalTex(W, H, (u, v, x, y) => hgt[y * W + x], 7)
  function paint(c1, c2) {
    const c = [new THREE.Color(c1), new THREE.Color(c2)].map((q) => q.getRGB({}, THREE.SRGBColorSpace))
    for (let k = 0; k < W * H; k++) { const q = c[pick[k]], s = Math.min(1, shade[k]); data[k * 4] = q.r * 255 * s; data[k * 4 + 1] = q.g * 255 * s; data[k * 4 + 2] = q.b * 255 * s; data[k * 4 + 3] = 255 }
    map.needsUpdate = true
  }
  return { map, normal, paint }
}

// 橘子皮毛孔
export function peel() {
  const S = 256, r = rng(11), h = new Float32Array(S * S)
  for (let n = 0; n < 520; n++) {
    const cx = r() * S, cy = r() * S, R = 3 + r() * 3.5
    for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const q = Math.hypot(x, y) / R; if (q < 1) { const k = ((cy + y + S | 0) % S) * S + (cx + x + S | 0) % S; h[k] = Math.min(h[k], -(1 - q * q)) } }
  }
  return normalTex(S, S, (u, v, x, y) => h[y * S + x], 1.6, { repeat: [3, 2] })
}

// 檸檬切面
export function lemonSlice() {
  const S = 512, d = new Uint8Array(S * S * 4), r = rng(5), jit = Array.from({ length: 400 }, r), hgt = new Float32Array(S * S), N = 9
  const col = (s) => { const c = new THREE.Color(s).getRGB({}, THREE.SRGBColorSpace); return [c.r, c.g, c.b] }
  const rind = col('#ffc400'), pith = col('#fff7cf'), pulp = col('#ffd91a'), light = col('#fff08a')
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const px = x / S * 2 - 1, py = y / S * 2 - 1, R = Math.hypot(px, py), A = (Math.atan2(py, px) / (Math.PI * 2) + 1) % 1 * N, seg = Math.floor(A), f = A - seg
    const side = Math.min(f, 1 - f) * R * (Math.PI * 2 / N), edge = Math.min(side - 0.018, 0.83 - R, (R - 0.07) * 0.8)
    const inside = smooth(0, 0.035, edge)
    const fib = Math.abs(Math.sin(f * 26 + jit[(seg * 37 + (R * 9 + f * 3 | 0) * 7) % 400] * 5 + R * 7)), mix = clamp(fib * 0.75 + R * 0.25)
    const i = (y * S + x) * 4, rk = smooth(0.9, 0.94, R)
    for (let c = 0; c < 3; c++) { let v = lerp(pith[c], lerp(light[c], pulp[c], mix), inside); v = lerp(v, rind[c], rk); d[i + c] = v * 255 }
    d[i + 3] = 255; hgt[y * S + x] = inside * (0.8 + fib * 0.25) + rk * 1.1
  }
  return { map: tex(d, S, S, { srgb: true, clampEdge: true }), normal: normalTex(S, S, (u, v, x, y) => hgt[y * S + x], 3, { clampEdge: true }) }
}

// 螢幕待機畫面：主題色漸層、太陽、兩層起伏
const SKY = { orchard: ['#ffd21a', '#ff7a12', '#ff0f78', '#0a2bdc', '#0618a0'], island: ['#0fd0d6', '#8ff3e4', '#ffe714', '#f0127f', '#a5075c'], sunset: ['#5a10c0', '#ff2f9e', '#ffb04a', '#ffd60a', '#1238c8'] }
export function standby() {
  const W = 414, H = 268, data = new Uint8Array(W * H * 4), t = tex(data, W, H, { srgb: true, clampEdge: true })
  return { t, paint(id) {
    if (id === 'y2k') { paintY2k(data, W, H); t.needsUpdate = true; return }
    const c = SKY[id].map((q) => { const v = new THREE.Color(q).getRGB({}, THREE.SRGBColorSpace); return [v.r, v.g, v.b] })
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H, i = (y * W + x) * 4, g = clamp((1 - v) * 1.35), R = Math.hypot((u - 0.64) * W / H, v - 0.6), sun = 1 - smooth(0.165, 0.171, R), halo = Math.exp(-R * R * 9) * 0.45
      const h1 = 0.3 + 0.07 * Math.sin(u * 7 + 0.6), h2 = 0.17 + 0.06 * Math.sin(u * 5 + 3.4), k1 = 1 - smooth(h1 - 0.004, h1 + 0.004, v), k2 = 1 - smooth(h2 - 0.004, h2 + 0.004, v)
      for (let k = 0; k < 3; k++) { let q = g < 0.5 ? lerp(c[0][k], c[1][k], g * 2) : lerp(c[1][k], c[2][k], g * 2 - 1); q = lerp(q + halo * 0.5, 1, sun); q = lerp(q, c[3][k] * (0.75 + 0.32 * v / h1), k1); q = lerp(q, c[4][k], k2); data[i + k] = clamp(q) * 255 }
      data[i + 3] = 255
    }
    t.needsUpdate = true
  } }
}
// Y2K 的待機畫面：跟丙手機的點陣螢幕同一套，青綠底、深藍字、一隻像素蝴蝶
function paintY2k(data, W, H) {
  const cv = document.createElement('canvas'), w = 138, h = 89; cv.width = w; cv.height = h
  const g = cv.getContext('2d', { willReadFrequently: true }), ink = '#063d5c', soft = '#17aab4'
  const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#8dfff2'); k.addColorStop(1, '#2ed6da'); g.fillStyle = k; g.fillRect(0, 0, w, h)
  const F = { 0: '3E5149453E', 1: '00427F4000', 2: '4261514946', 3: '2141454B31', A: '7E1111117E', C: '3E41414122', D: '7F4141221C', E: '7F49494941', I: '00417F4100', M: '7F020C027F', R: '7F09192946', Y: '0708700807', '/': '2010080402' }
  const pix = (s, x, y, color, n = 1) => { g.fillStyle = color; for (const ch of s) { const b = F[ch]; if (b) for (let i = 0; i < 5; i++) { const v = parseInt(b.slice(i * 2, i * 2 + 2), 16); for (let j = 0; j < 7; j++) if (v >> j & 1) g.fillRect(x + i * n, y + j * n, n, n) } x += 6 * n } }
  g.fillStyle = ink; for (let i = 0; i < 4; i++) g.fillRect(6 + i * 4, 12 - i * 2, 3, 3 + i * 2); g.fillRect(116, 6, 15, 1); g.fillRect(116, 13, 15, 1); g.fillRect(116, 6, 1, 8); g.fillRect(130, 6, 1, 8); g.fillRect(131, 8, 2, 4); for (let i = 0; i < 3; i++) g.fillRect(118 + i * 4, 8, 3, 4)
  g.fillStyle = soft; for (let x = 5; x < w - 5; x += 3) g.fillRect(x, 18, 1, 1)
  pix('READY', 10, 29, soft, 3); pix('READY', 8, 27, ink, 3)
  pix('CAMERA', 9, 56, ink); pix('2001', 9, 70, ink, 2)
  const FLY = ['.##.....##.', '#oo#...#oo#', '#ooo#.#ooo#', '#oooo#oooo#', '.#ooo#ooo#.', '..##o#o##..', '.#oo###oo#.', '.#oo#.#oo#.', '..##...##..']
  FLY.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '.') return; g.fillStyle = ch === '#' ? ink : soft; g.fillRect(100 + i * 3, 50 + j * 3, 3, 3) }))
  const src = g.getImageData(0, 0, w, h).data
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((h - 1 - (y * h / H | 0)) * w + (x * w / W | 0)) * 4, i = (y * W + x) * 4; data[i] = src[s]; data[i + 1] = src[s + 1]; data[i + 2] = src[s + 2]; data[i + 3] = 255 }
}
// 閃光燈亮起時的光暈和十字光
export function flare() {
  const S = 256, d = new Uint8Array(S * S * 4)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * 2 - 1, v = y / S * 2 - 1, r = Math.hypot(u, v), f = 1 - smooth(0.55, 1, r), i = (y * S + x) * 4
    const g = clamp((Math.exp(-r * r * 26) + 0.38 * Math.exp(-r * 4.2) + 0.55 * Math.exp(-Math.abs(v) * 60 - Math.abs(u) * 3.4) + 0.35 * Math.exp(-Math.abs(u) * 60 - Math.abs(v) * 4.5)) * f)
    d[i] = 255 * g; d[i + 1] = 252 * g; d[i + 2] = 240 * g; d[i + 3] = 255
  }
  return tex(d, S, S, { srgb: true, clampEdge: true })
}

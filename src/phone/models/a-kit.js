// 甲「銀色未來機」的零件庫：輪廓、曲面、貼圖、棚光、背景。組裝在 a.js
// 座標：闔起來時正面朝 +Z，轉軸在上緣；上片 z>0、下片 z<0
import * as THREE from 'three'
import { puff } from '../../camera/y2k.js'
import { fill, lathe, merge } from '../../camera/geo.js'
import { lacquer, gel, metal, matte, glass } from '../../y2k/materials.js'

export const YA = -1.37, YB = 1.62, HY = 1.66, HR = 0.265, WALL = 0.07, DEPTH = 0.33
export const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep

// —— 輪廓：下面圓胖、中間收腰、肩膀寬、靠轉軸再收 ——
const KEYS = [[-1.37, 0.72], [-0.98, 0.83], [-0.58, 0.83], [-0.02, 0.755], [0.37, 0.775], [0.81, 0.9], [1.18, 0.91], [1.62, 0.76]]
function spline(y) {
  const i = Math.max(0, Math.min(KEYS.length - 2, KEYS.findIndex((k) => k[0] > y) - 1 + (y >= YB ? KEYS.length : 0)))
  const p = (j) => KEYS[clamp(j, 0, KEYS.length - 1)], [y1, w1] = p(i), [y2, w2] = p(i + 1), t = clamp((y - y1) / (y2 - y1), 0, 1)
  const m1 = (w2 - p(i - 1)[1]) / (y2 - p(i - 1)[0] || 1) * (y2 - y1), m2 = (p(i + 2)[1] - w1) / (p(i + 2)[0] - y1 || 1) * (y2 - y1), t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * w1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * w2 + (t3 - t2) * m2
}
export const cap = (d, r) => (d >= r ? 1 : Math.sqrt(Math.max(0, 1 - ((r - d) / r) ** 2)))
export const half = (y) => spline(y) * cap(y - YA, 0.6)
export const depth = (y) => DEPTH * cap(y - YA, 0.6) * (0.55 + 0.45 * cap(YB - y, 0.55))
export const wall = (y) => 0.012 + (WALL - 0.012) * cap(y - YA, 0.3)
// 正面曲面的高度，s 是橫向位置 -1～1
export const rise = (s, y) => wall(y) + depth(y) * Math.max(0, 1 - Math.abs(s) ** 3) ** (1 / 2.4)
export const surf = (x, y) => rise(x / (half(y) || 1), y)

// 一塊曲面：橫向 u0～u1，縱向兩條弧線 lo(s)、hi(s) 之間。wall：邊緣往下折到接合面
export const detail = { k: 1 }
const seg = (n, min) => Math.max(min, Math.round(n * detail.k))
export function patch({ u0 = -1, u1 = 1, lo = () => YA, hi = () => YB, z = 1, shrink = 1, wall = false, flip = false, nx = 48, ny = 40 }) {
  nx = seg(nx, 8); ny = seg(ny, 12)
  const pos = [], uv = [], index = []
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const a = u0 + (u1 - u0) * i / nx, s = (u0 === -1 && u1 === 1) ? Math.sin(a * Math.PI / 2) : a
    const v = 0.5 - 0.5 * Math.cos(j / ny * Math.PI), y = lo(s) + (hi(s) - lo(s)) * v, x = s * half(y) * shrink
    const edge = wall && ((i === 0 && u0 === -1) || (i === nx && u1 === 1))
    const h = edge ? 0.012 : rise(s, y) * (typeof z === 'function' ? z(s, y) : z)
    pos.push(x, y, flip ? -h : h); uv.push((x + 1) / 2, (y + 1.9) / 3.6)
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1
    flip ? index.push(a, c, b, b, c, d) : index.push(a, b, c, b, d, c)
  }
  const g = new THREE.BufferGeometry(); g.setIndex(index)
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals()
  return g
}
// 內面：朝蓋合那一側微微鼓起。dir 1 是下片（朝 +Z），-1 是上片
export const bulge = (x, y) => Math.max(0, 1 - Math.abs(x / (half(y) || 1)) ** 2.4) * cap(y - YA, 0.7) * cap(YB - y, 0.5)
export const baseZ = (x, y) => -0.014 + 0.15 * bulge(x, y)
export const lidZ = (x, y) => 0.014 - 0.11 * bulge(x, y)
export function inner(dir, inset, lift, ya = YA, yb = YB, round = 0.001) {
  const nx = seg(40, 18), ny = seg(56, 26), pos = [], uv = [], index = []
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const y = ya + (yb - ya) * (0.5 - 0.5 * Math.cos(j / ny * Math.PI)), s = Math.sin((i / nx * 2 - 1) * Math.PI / 2)
    const w = Math.max(0, half(y) - inset) * cap(y - ya, round), x = s * w
    pos.push(x, y, (dir > 0 ? baseZ(x, y) : lidZ(x, y)) + dir * lift); uv.push((x + 1) / 2, (y - YA) / (YB - YA))
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1
    dir > 0 ? index.push(a, b, c, b, d, c) : index.push(a, c, b, b, c, d)
  }
  const g = new THREE.BufferGeometry(); g.setIndex(index)
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals()
  return g
}

// —— 貼圖 ——
export function canvas(w, h, draw, { pixel = false, color = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d', { willReadFrequently: true }), w, h)
  const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  if (pixel) { t.magFilter = THREE.NearestFilter }
  return t
}
// 機身座標（x -1～1、y -1.9～1.7）的畫布
export const onBody = (draw) => canvas(1000, 1800, (g) => draw(g, (x) => (x + 1) * 500, (y) => (1.7 - y) * 500))
// 冰藍窗裡看到的電路板
export const board = () => onBody((g, X, Y) => {
  g.fillStyle = '#0b3f66'; g.fillRect(0, 0, 1000, 1800)
  let r = 7; const rand = () => (r = (r * 16807) % 2147483647) / 2147483647
  g.lineWidth = 4; g.strokeStyle = '#3fd0e8'
  for (let i = 0; i < 90; i++) { let x = 80 + rand() * 840, y = 200 + rand() * 1200; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { const d = 20 + rand() * 90; if (k % 2) y += d * (rand() > .5 ? 1 : -1); else x += d * (rand() > .5 ? 1 : -1); g.lineTo(x, y) } g.stroke(); g.fillStyle = '#d8f6ff'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill() }
  for (let i = 0; i < 26; i++) { const x = 130 + rand() * 700, y = 300 + rand() * 1000, w = 30 + rand() * 80; g.fillStyle = rand() > .35 ? '#061a2e' : '#c9d4e0'; g.fillRect(x, y, w, 24 + rand() * 50) }
  g.strokeStyle = 'rgba(190,240,255,.5)'; g.lineWidth = 9; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(X(-0.75), Y(-0.34 + i * 0.045) ); g.lineTo(X(-0.35), Y(-0.34 + i * 0.045)); g.stroke() }
})
// 印在銀漆上的細線和小字
export const prints = () => onBody((g, X, Y) => {
  const ink = '#1d3c66'; g.strokeStyle = g.fillStyle = ink; g.lineCap = 'round'
  const ring = (x, y, r, w = 3, a = 0, b = 7) => { g.lineWidth = w; g.beginPath(); g.arc(X(x), Y(y), r * 500, a, b); g.stroke() }
  const line = (x1, y1, x2, y2, w = 2.5) => { g.lineWidth = w; g.beginPath(); g.moveTo(X(x1), Y(y1)); g.lineTo(X(x2), Y(y2)); g.stroke() }
  const word = (t, x, y, size, space = 4) => { g.font = `bold ${size}px 'DejaVu Sans', sans-serif`; g.letterSpacing = space + 'px'; g.textAlign = 'center'; g.fillText(t, X(x), Y(y)) }
  // 下半：喇叭周圍的同心弧、十字、字樣
  for (const [r, a, b] of [[0.3, 3.5, 5.9], [0.36, 3.8, 5.6], [0.42, 4.3, 5.1]]) ring(0, -0.77, r, 3, a, b)
  for (const x of [-0.5, 0.5]) { line(x - 0.05, -0.6, x + 0.05, -0.6); line(x, -0.55, x, -0.65); ring(x, -0.6, 0.028, 2) }
  word('SILVER  SERIES', 0, -0.33, 30, 8); word('DIGITAL ・ 2001', 0, -1.13, 26, 5)
  line(-0.34, -0.39, 0.34, -0.39)
  word('▲ ANT', 0.4, 1.325, 20, 2); word('VX-2', -0.36, 1.315, 34, 3); line(-0.56, 1.29, 0.56, 1.29, 2)
})

// 低解析度單色字：先畫在小畫布上，再二值化
export function pixels(w, h, bg, ink, draw, accent) {
  return canvas(w, h, (g) => {
    g.fillStyle = '#000'; g.textBaseline = 'top'
    const text = (t, x, y, size, align = 'left') => { g.font = `bold ${size}px 'DejaVu Sans Mono', 'Noto Sans CJK TC', monospace`; g.textAlign = align; g.fillText(t, x, y) }
    draw(g, text)
    const d = g.getImageData(0, 0, w, h), p = new THREE.Color(), px = d.data, rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    const B = rgb(bg), I = rgb(ink), A = accent ? rgb(accent) : I
    for (let i = 0; i < px.length; i += 4) { const on = px[i + 3] > 110, c = on ? (px[i] > 128 ? A : I) : B, grid = (i / 4 % w + Math.floor(i / 4 / w)) % 2 ? 1 : 0.95; px[i] = c[0] * grid; px[i + 1] = c[1] * grid; px[i + 2] = c[2] * grid; px[i + 3] = 255 }
    g.putImageData(d, 0, 0)
  }, { pixel: true })
}
export const bars = (g, x, y) => { for (let i = 0; i < 4; i++) g.fillRect(x + i * 4, y + 6 - i * 2, 3, 3 + i * 2) }
export const battery = (g, x, y) => { g.fillRect(x, y, 15, 1); g.fillRect(x, y + 7, 15, 1); g.fillRect(x, y, 1, 8); g.fillRect(x + 14, y, 1, 8); g.fillRect(x + 15, y + 2, 2, 4); for (let i = 0; i < 3; i++) g.fillRect(x + 2 + i * 4, y + 2, 3, 4) }
export const outerLcd = () => pixels(96, 72, '#a8ecff', '#06265c', (g, text) => {
  bars(g, 4, 3); battery(g, 75, 4); g.fillRect(0, 15, 96, 1)
  text('10:28', 48, 21, 27, 'center'); const n = new Date(); text(`${n.getMonth() + 1}/${n.getDate()} (${'日一二三四五六'[n.getDay()]})`, 48, 53, 12, 'center')
})
export const innerLcd = () => pixels(132, 168, '#bdf0ff', '#0a2a66', (g, text) => {
  bars(g, 4, 3); battery(g, 111, 4); g.fillRect(0, 15, 132, 1)
  text('10:28', 66, 20, 36, 'center'); const n = new Date(); text(`${n.getMonth() + 1}月${n.getDate()}日 (${'日一二三四五六'[n.getDay()]})`, 66, 60, 13, 'center')
  // 線框地球和衛星軌道
  g.strokeStyle = '#000'; g.lineWidth = 1.6; const o = (rx, ry, t = 0) => { g.beginPath(); g.ellipse(66, 112, rx, ry, t, 0, 7); g.stroke() }
  o(28, 28); o(28, 10); o(28, 20); o(11, 28); o(21, 28); o(46, 14, -0.35)
  g.fillStyle = '#f00'; g.beginPath(); g.arc(107, 97, 4, 0, 7); g.fill(); g.fillStyle = '#000'
  g.fillRect(0, 148, 132, 20); g.clearRect(4, 150, 40, 16); g.clearRect(88, 150, 40, 16); text('選單', 24, 152, 12, 'center'); text('電話簿', 108, 152, 12, 'center')
})

// —— 冷調攝影棚：左上大柔光箱、右側細長邊光、下面暗 ——
export function studio(renderer, soft = false) {
  const s = new THREE.Scene()
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){ vec3 n = normalize(d); vec3 c = mix(vec3(.05,.06,.10), vec3(.34,.40,.52), smoothstep(-.5,.05,n.y)); c = mix(c, vec3(.9,.93,1.), smoothstep(.1,.85,n.y)); c += vec3(.12,.36,.62) * smoothstep(-.55,-.95,n.y); c = mix(c, max(c, vec3(.55,.60,.72)), ${soft ? '.85' : '0.'}); c *= 1. - ${soft ? '.08' : '.55'} * smoothstep(.12,.0,abs(n.y + .12)); gl_FragColor = vec4(c,1.); }` })))
  const box = (w, h, x, y, z, color, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  box(9, 5, -8, 9, 9, '#ffffff', 3.2); box(1.1, 14, 12, 2, 3, '#e8f6ff', 4); box(1.6, 12, -13, 0, -2, '#59d8ff', 2.4); box(10, 1.2, 2, -3, 13, '#cfe4ff', 1.1)
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.02, 0.1, 60); pm.dispose()
  s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
  return rt
}


// 背景：一大片放在手機後面的板子。畫面高約 640 像素＝7.5 單位
export function backdrop() {
  const W = 2048, H = 1200, V = 640, cx = W / 2, top = (H - V) / 2
  const tex = canvas(W, H, (g) => {
    const Y = (f) => top + V * f, cy = Y(0.47), u = V / 1000
    const lin = g.createLinearGradient(0, Y(0), 0, Y(1)); for (const [s, col] of [[0, '#1c4fc4'], [0.35, '#4f9df0'], [0.62, '#d9efff'], [0.72, '#a9c6e8'], [1, '#2c4f9e']]) lin.addColorStop(s, col); g.fillStyle = lin; g.fillRect(0, 0, W, H)
    const glow = (x, y, r, col) => { const a = g.createRadialGradient(x, y, 0, x, y, r); a.addColorStop(0, col); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2) }
    glow(cx, cy, 560 * u, 'rgba(255,255,255,.9)'); glow(cx - 330, Y(0.22), 300 * u, 'rgba(90,240,255,.65)'); glow(cx + 360, Y(0.6), 340 * u, 'rgba(160,130,255,.6)')
    const hz = Y(0.68); g.strokeStyle = 'rgba(235,250,255,.55)'; g.lineWidth = 1.4
    for (let i = -30; i <= 30; i++) { g.beginPath(); g.moveTo(cx + i * 34 * u, hz); g.lineTo(cx + i * 260 * u, H); g.stroke() }
    for (let i = 1; i < 17; i++) { const y = hz + (Y(1) - hz) * (i / 10) ** 1.8; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() }
    const ring = (r, lw, a = 0, b = Math.PI * 2, col = 'rgba(255,255,255,.75)') => { g.strokeStyle = col; g.lineWidth = lw * u; g.beginPath(); g.arc(cx, cy, r * u, a, b); g.stroke() }
    ring(330, 2.5); ring(352, 14, -0.4, 0.9, 'rgba(255,255,255,.55)'); ring(352, 14, 2.6, 3.9, 'rgba(255,255,255,.55)'); ring(430, 2); ring(520, 1.5, 0, 7, 'rgba(255,255,255,.4)')
    for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2, r0 = 430 * u, r1 = (i % 5 ? 441 : 452) * u; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke() }
    for (let i = 0; i < 7; i++) { g.strokeStyle = `rgba(${i % 2 ? '120,240,255' : '255,255,255'},${0.65 - i * 0.07})`; g.lineWidth = (i === 0 ? 7 : 2) * u; g.beginPath(); g.moveTo(0, Y(0.9 - i * 0.022)); g.bezierCurveTo(cx - 350, Y(0.92 - i * 0.03), cx + 40, Y(0.2 + i * 0.03), W, Y(0.08 + i * 0.026)); g.stroke() }
    const star = (x, y, r) => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? r * 0.16 : r; g.lineTo(x + Math.cos(a) * k * u, y + Math.sin(a) * k * u) } g.fill() }
    star(cx - 300, Y(0.2), 34); star(cx + 290, Y(0.3), 22); star(cx + 250, Y(0.76), 16)
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `bold ${18 * u}px 'DejaVu Sans'`; g.letterSpacing = 5 * u + 'px'
    g.fillText('NEW DIGITAL AGE', cx - 390, Y(0.95)); g.fillText('2001 ▸▸', cx + 290, Y(0.06))
    g.save(); g.translate(cx, Y(0.875)); g.scale(1, 0.16); glow(0, 0, 230 * u, 'rgba(10,30,90,.55)'); g.restore()
  })
  const scale = 7.5 / V // 在 z = 0 的比例；板子放在 z = -6，照鏡頭距離 9 放大
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W * scale * 15 / 16.1, H * scale * 15 / 16.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, depthWrite: false, fog: false }))
  m.position.z = -6; m.renderOrder = -10; m.raycast = () => {}
  return m
}

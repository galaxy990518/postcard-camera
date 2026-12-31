// 丙的平面圖樣：按鍵印刷、機身印刷、透明窗裡的電路板、兩個低解析度螢幕。全部自己畫，沒有任何真的品牌
import * as THREE from 'three'

const TAU = Math.PI * 2, PINK = '#e8127e', INK = '#4a4458'
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })] }
const texture = (c, pixel) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (pixel) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false } return t }
// 畫布對到機身座標：x0、y0 是左下角，w、h 是涵蓋多大。之後就用機身的單位畫（y 往上）
function sheet(x0, y0, w, h, W = 1024, H = 1024) {
  const [c, g] = canvas(W, H); g.setTransform(W / w, 0, 0, -H / h, -x0 * W / w, H + y0 * H / h); g.lineCap = g.lineJoin = 'round'; return [c, g]
}
function text(g, s, x, y, size, { color = INK, font = '600', align = 'center', turn = 0, gap = 0 } = {}) {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(size / 100, -size / 100); g.font = `${font} 100px "Helvetica Neue", Arial, "Liberation Sans", sans-serif`; g.letterSpacing = gap + 'px'; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, 0, 0); g.restore()
}
// 自己畫的數字：細一點、微微往前斜，像當年的按鍵字
const DIGIT = { 0: 'M2 4Q2 1 5 1Q8 1 8 4V10Q8 13 5 13Q2 13 2 10Z', 1: 'M3.4 3.2L5.6 1V13', 2: 'M2 4Q2 1 5 1Q8 1 8 4Q8 6 6 7.6L2 13H8', 3: 'M2 2.5Q3.4 1 5 1Q8 1 8 4Q8 6.7 5 6.7Q8 6.7 8 10Q8 13 5 13Q3 13 2 11.4', 4: 'M6.4 13V1L1.6 9.4H8.6', 5: 'M7.8 1H3L2.4 6.4Q3.5 5.5 5 5.5Q8 5.5 8 9.2Q8 13 5 13Q3 13 2 11.4', 6: 'M7.5 2.2Q6.5 1 5 1Q2 1 2 5V10Q2 13 5 13Q8 13 8 9.8Q8 6.4 5 6.4Q2.6 6.4 2 9', 7: 'M2 1H8L4.2 13', 8: 'M5 6.6Q2.4 6.6 2.4 3.8Q2.4 1 5 1Q7.6 1 7.6 3.8Q7.6 6.6 5 6.6Q2 6.6 2 9.8Q2 13 5 13Q8 13 8 9.8Q8 6.6 5 6.6', 9: 'M2.5 11.8Q3.5 13 5 13Q8 13 8 9V4Q8 1 5 1Q2 1 2 4.2Q2 7.6 5 7.6Q7.4 7.6 8 5', '*': 'M5 3.6V10.4M2.2 5.3L7.8 8.7M7.8 5.3L2.2 8.7', '#': 'M4 2.8L3 11.2M7.2 2.8L6.2 11.2M1.8 5.4H8.6M1.4 8.6H8.2' }
function digit(g, d, x, y, h, color, w = 1.35) { g.save(); g.translate(x, y); g.transform(1, 0, 0.13, 1, 0, 0); g.scale(h / 14, -h / 14); g.translate(-5, -7); g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(DIGIT[d])); g.restore() }

// —— 按鍵：沿著往上彎的弧線排，越外側越斜 ——
export const NAV = { w: 0.66, h: 0.46, y: 0.83 }
const SUB = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ', 0: '+' }
export const KEYS = []
'123456789*0#'.split('').forEach((d, i) => { const c = i % 3 - 1, r = Math.floor(i / 3); KEYS.push({ d, sub: SUB[d] ?? '', x: c * (0.425 - r * 0.012), y: 0.01 - r * 0.272 + Math.abs(c) * 0.062, w: 0.375 - r * 0.008, h: 0.2, a: c * 0.2, k: 2.2 }) })
KEYS.push({ icon: 'soft', x: -0.545, y: 0.98, w: 0.3, h: 0.135, a: 0.95 }, { icon: 'soft', x: 0.545, y: 0.98, w: 0.3, h: 0.135, a: -0.95 }, { icon: 'call', x: -0.5, y: 0.47, w: 0.32, h: 0.17, a: -0.5 }, { icon: 'end', x: 0.5, y: 0.47, w: 0.32, h: 0.17, a: 0.5 }, { icon: 'C', x: 0, y: 0.4, w: 0.27, h: 0.14, a: 0 })
export const KEYMAP = [-0.8, -1.25, 1.6, 2.4]
function handset(g, x, y, s, color, flip) { g.save(); g.translate(x, y); g.rotate(flip ? 0 : 2.3); g.scale(s, s); g.fillStyle = color; g.beginPath(); g.moveTo(-1, -0.15); g.quadraticCurveTo(0, 0.95, 1, -0.15); g.lineTo(0.95, -0.5); g.quadraticCurveTo(0.7, -0.62, 0.45, -0.45); g.lineTo(0.42, -0.1); g.quadraticCurveTo(0, 0.12, -0.42, -0.1); g.lineTo(-0.45, -0.45); g.quadraticCurveTo(-0.7, -0.62, -0.95, -0.5); g.closePath(); g.fill(); g.restore() }
export function keyPrint() {
  const [c, g] = sheet(...KEYMAP); g.fillStyle = '#fff'; g.fillRect(-1, -2, 3, 5)
  for (const k of KEYS) {
    g.save(); g.translate(k.x, k.y); g.rotate(k.a * 0.6)
    if (k.d) { const sub = k.sub.length; digit(g, k.d, sub ? -0.075 : 0, 0, 0.118, INK); if (sub) text(g, k.sub, 0.062, -0.006, k.sub === '+' ? 0.08 : 0.047, { color: PINK, font: '700', gap: 2 }) }
    else if (k.icon === 'call') { g.rotate(-k.a * 0.6); handset(g, 0, 0, 0.058, '#12a86a') } else if (k.icon === 'end') { g.rotate(-k.a * 0.6); handset(g, 0, -0.005, 0.058, '#ef2347', true) }
    else if (k.icon === 'C') text(g, 'CLR', 0, 0, 0.066, { font: '700', gap: 4 }); else { g.fillStyle = PINK; g.beginPath(); g.roundRect(-0.05, -0.011, 0.1, 0.022, 0.011); g.fill() }
    g.restore()
  }
  return texture(c)
}

// —— 印刷 ——
const cross = (g, x, y, r) => { g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke() }
const ring = (g, x, y, r, a = 0, b = TAU) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke() }
// 一筆畫的線條蝴蝶（半邊畫一次、鏡射一次）
function butterfly(g, x, y, s, turn, color, w) {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(s, s); g.strokeStyle = color; g.lineWidth = w / s
  for (const k of [1, -1]) {
    g.save(); g.scale(k, 1)
    const up = new Path2D('M0.03 0.04 C0.16 0.42 0.52 0.86 0.86 0.78 C1.1 0.7 1 0.3 0.74 0.12 C0.5 -0.02 0.22 0 0.03 0.0'), low = new Path2D('M0.03 -0.04 C0.3 -0.04 0.62 -0.12 0.68 -0.36 C0.72 -0.6 0.5 -0.78 0.36 -0.66 C0.2 -0.54 0.08 -0.3 0.03 -0.1'), tail = new Path2D('M0.4 -0.68 C0.44 -0.86 0.58 -0.96 0.7 -0.9 C0.78 -0.84 0.7 -0.76 0.64 -0.8')
    g.stroke(up); g.stroke(low); g.stroke(tail); g.lineWidth = w * 0.6 / s; g.stroke(new Path2D('M0.22 0.16 C0.38 0.42 0.6 0.62 0.78 0.6 C0.9 0.56 0.84 0.36 0.66 0.24 C0.52 0.14 0.36 0.12 0.22 0.16')); g.stroke(new Path2D('M0.24 -0.16 C0.4 -0.18 0.54 -0.26 0.54 -0.4 C0.52 -0.52 0.42 -0.56 0.36 -0.48')); g.lineWidth = w / s; g.stroke(new Path2D('M0.02 0.16 C0.04 0.34 0.12 0.48 0.24 0.56')); g.fillStyle = color; g.beginPath(); g.arc(0.25, 0.575, 0.03, 0, TAU); g.fill(); g.restore()
  }
  g.fillStyle = color; g.beginPath(); g.ellipse(0, -0.05, 0.035, 0.26, 0, 0, TAU); g.fill(); g.restore()
}
// 刻線：一條暗、旁邊一條亮，看起來像壓進去的淺溝。outline(t, k) 給機身輪廓上的點
function groove(g, outline, k, flip = 1) { for (const [d, color, w] of [[0.0065 * flip, 'rgba(255,255,255,.95)', 0.007], [0, 'rgba(96,74,104,.62)', 0.0065]]) { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 240; i++) { const [x, y] = outline(i / 240 * TAU, k); g.lineTo(x, y - d) } g.stroke() } }
const dimple = (g, x, y, r) => { const k = g.createRadialGradient(x - r * 0.2, y + r * 0.3, 0, x, y, r); k.addColorStop(0, '#0d0812'); k.addColorStop(0.75, '#2a2033'); k.addColorStop(1, 'rgba(60,50,72,.5)'); g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = r * 0.22; g.beginPath(); g.arc(x, y, r * 1.05, Math.PI * 1.1, Math.PI * 1.9); g.stroke() }
export function lidPrint() {
  const [c, g] = sheet(-0.6, -1.32, 1.24, 1.24)
  butterfly(g, 0.2, -0.72, 0.27, -0.24, PINK, 0.0115)
  g.strokeStyle = PINK; g.lineWidth = 0.0045; ring(g, 0.2, -0.72, 0.345, 0.5, 2.0); ring(g, 0.2, -0.72, 0.345, 3.6, 5.6); g.strokeStyle = 'rgba(74,68,88,.75)'; g.lineWidth = 0.004; ring(g, 0.2, -0.72, 0.375, 5.0, 6.7); for (let i = 0; i < 15; i++) { const a = 5.0 + i * 0.121; g.beginPath(); g.moveTo(0.2 + Math.cos(a) * 0.375, -0.72 + Math.sin(a) * 0.375); g.lineTo(0.2 + Math.cos(a) * 0.392, -0.72 + Math.sin(a) * 0.392); g.stroke() }
  cross(g, 0.52, -0.43, 0.02); cross(g, -0.12, -1.04, 0.02)
  for (let r = 0; r < 3; r++) for (let i = -2 - r; i <= 2 + r; i++) { const a = -Math.PI / 2 + i * 0.062 / (0.6 + r * 0.055) ; dimple(g, 0.08 + Math.cos(a) * (0.6 + r * 0.055), -0.6 + Math.sin(a) * (0.6 + r * 0.055) + 0.0, 0.0145) }
  text(g, 'pocket communicator', 0.52, -0.285, 0.031, { align: 'right', font: 'italic 700', gap: 4 }); text(g, 'digital / 2001', 0.52, -0.323, 0.024, { align: 'right', color: PINK, font: '700', gap: 6 })
  return texture(c)
}
export function basePrint(part, outline) {
  if (part) { // 上半：方向鍵四周
    const [c, g] = sheet(-0.9, 0.1, 1.8, 1.38); groove(g, outline, 0.915); halo(g, KEYS); g.strokeStyle = INK; g.lineWidth = 0.005; ring(g, 0, NAV.y, 0.4, 0.95, 2.19); for (const s of [1, -1]) { cross(g, s * 0.27, 1.215, 0.016) }
    text(g, 'MENU', -0.375, 1.125, 0.03, { font: '700', gap: 2, turn: 0.62 }); text(g, 'ALBUM', 0.375, 1.125, 0.03, { font: '700', gap: 2, turn: -0.62 }); return texture(c)
  }
  const [c, g] = sheet(-0.9, -1.5, 1.8, 1.6); groove(g, outline, 0.915); halo(g, KEYS)
  for (const [x, y] of [[-0.05, -1.1], [0, -1.1], [0.05, -1.1], [-0.025, -1.14], [0.025, -1.14]]) dimple(g, x, y, 0.013)
  g.strokeStyle = PINK; g.lineWidth = 0.005; ring(g, 0, 1.7, 3.0, -Math.PI / 2 - 0.1, -Math.PI / 2 - 0.035); ring(g, 0, 1.7, 3.0, -Math.PI / 2 + 0.035, -Math.PI / 2 + 0.1); text(g, 'type C', 0, -1.3, 0.04, { font: 'italic 700', color: PINK, gap: 6 }); return texture(c)
}
function halo(g, keys) { // 鍵縫裡透出來的桃紅背光
  g.save(); for (let i = 0; i < 12; i++) for (const k of keys) { const grow = 0.058 - i * 0.004; g.fillStyle = `rgba(255,40,145,${0.03 + i * 0.022})`; g.beginPath(); g.ellipse(k.x, k.y, k.w / 2 + grow, k.h / 2 + grow, k.a, 0, TAU); g.fill() } g.restore()
}
export function topPrint(outline) { // 打開後看到的方向，y 從轉軸往上 0～3
  const [c, g] = sheet(-0.9, 0, 1.8, 3, 1024, 1706); groove(g, (t, k) => { const [x, y] = outline(t, k); return [x, 1.47 - y] }, 0.915)
  for (let r = 0; r < 2; r++) for (let i = -4 + r; i <= 4 - r; i++) { const a = Math.PI / 2 + i * 0.085; dimple(g, Math.cos(a) * (0.62 + r * 0.055), 1.86 + Math.sin(a) * (0.62 + r * 0.055), 0.015) }
  g.strokeStyle = PINK; g.lineWidth = 0.005; ring(g, 0, 1.82, 0.82, 1.25, 1.89); for (const s of [1, -1]) cross(g, s * 0.42, 2.36, 0.014)
  text(g, 'silver pink edition', 0, 2.26, 0.032, { font: 'italic 700', gap: 6 })
  butterfly(g, 0, 0.5, 0.075, 0, PINK, 0.0065); g.strokeStyle = INK; g.lineWidth = 0.004; for (const s of [1, -1]) { g.beginPath(); g.moveTo(s * 0.13, 0.5); g.lineTo(s * 0.4, 0.5); g.stroke(); cross(g, s * 0.45, 0.5, 0.014) }
  return texture(c)
}

// —— 透明窗裡面：電路板、晶片、螺絲柱、排線 ——
export const INSIDE = [-0.75, -1.1, 1.5, 2.4]
export function inside() {
  const [c, g] = sheet(...INSIDE); let seed = 5; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  g.fillStyle = '#b9b2bd'; g.fillRect(-1, -2, 3, 4)
  g.strokeStyle = '#ece6ee'; g.lineWidth = 0.007; for (let i = 0; i < 46; i++) { let x = -0.7 + R() * 1.4, y = -1 + R() * 2.2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { const d = Math.floor(R() * 4) * Math.PI / 4 * (R() > 0.5 ? 1 : -1), l = 0.06 + R() * 0.2; x += Math.cos(d) * l; y += Math.sin(d) * l; g.lineTo(x, y) } g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 0.012, 0, TAU); g.fill() }
  for (const [x, y, w, h] of [[-0.39, -0.34, 0.16, 0.22], [-0.06, 0.13, 0.3, 0.16], [0.27, 0.21, 0.14, 0.14], [-0.42, 0.24, 0.16, 0.12], [-0.375, -0.62, 0.09, 0.14]]) { g.fillStyle = '#f1ecf2'; for (let i = 0; i < 9; i++) { g.fillRect(x - w / 2 - 0.018, y - h / 2 + (i + 0.3) * h / 9, w + 0.036, h / 9 * 0.45) } g.fillStyle = '#3a3242'; g.fillRect(x - w / 2, y - h / 2, w, h); g.fillStyle = '#6a6074'; g.fillRect(x - w / 2 + 0.012, y + h / 2 - 0.03, w - 0.024, 0.012); g.fillStyle = '#a89db0'; g.beginPath(); g.arc(x - w / 2 + 0.025, y - h / 2 + 0.025, 0.009, 0, TAU); g.fill() }
  for (let i = 0; i < 40; i++) { const x = -0.66 + R() * 1.3, y = -0.9 + R() * 2; g.fillStyle = R() > 0.5 ? '#f6f0e4' : '#5c5266'; g.fillRect(x, y, 0.034, 0.018) }
  for (const [x, y] of [[-0.53, 0.86], [0.5, 0.88], [0.44, 0.06], [-0.31, -0.02], [-0.42, -0.9]]) { g.fillStyle = '#4a4152'; g.beginPath(); g.arc(x, y, 0.075, 0, TAU); g.fill(); const k = g.createLinearGradient(x - 0.05, y + 0.05, x + 0.05, y - 0.05); k.addColorStop(0, '#ffffff'); k.addColorStop(1, '#8d8496'); g.fillStyle = k; g.beginPath(); g.arc(x, y, 0.058, 0, TAU); g.fill(); g.strokeStyle = '#3a3242'; g.lineWidth = 0.014; cross(g, x, y, 0.03) }
  return texture(c)
}

// —— 點陣螢幕 ——
const F = { 0: '3E5149453E', 1: '00427F4000', 2: '4261514946', 3: '2141454B31', 4: '1814127F10', 5: '2745454539', 6: '3C4A494930', 7: '0171090503', 8: '3649494936', 9: '064949291E', ':': '0000360000', '/': '2010080402', A: '7E1111117E', C: '3E41414122', D: '7F4141221C', E: '7F49494941', H: '7F0808087F', I: '00417F4100', L: '7F40404040', M: '7F020C027F', N: '7F0408107F', U: '3F4040403F', T: '01017F0101', W: '3F4038403F', F: '7F09090901', O: '3E4141413E', S: '4649494931', R: '7F09192946', Y: '0708700807', P: '7F09090906', G: '3E4149497A' }
function pix(g, s, x, y, color, k = 1, kx = k) { g.fillStyle = color; for (const ch of s) { const b = F[ch]; if (b) for (let i = 0; i < 5; i++) { const v = parseInt(b.slice(i * 2, i * 2 + 2), 16); for (let j = 0; j < 7; j++) if (v >> j & 1) g.fillRect(x + i * kx, y + j * k, kx, k) } x += (ch === ':' ? 5 : 6) * kx } }
const FLY = ['.##.....##.', '#oo#...#oo#', '#ooo#.#ooo#', '#oooo#oooo#', '.#ooo#ooo#.', '..##o#o##..', '.#oo###oo#.', '.#oo#.#oo#.', '..##...##..']
const fly = (g, x, y, k, line, fill) => FLY.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '.') return; g.fillStyle = ch === '#' ? line : fill; g.fillRect(x + i * k, y + j * k, k, k) }))
const battery = (g, x, y, ink) => { g.fillStyle = ink; g.fillRect(x, y, 11, 1); g.fillRect(x, y + 5, 11, 1); g.fillRect(x, y, 1, 6); g.fillRect(x + 10, y, 1, 6); g.fillRect(x + 11, y + 2, 1, 2); for (let i = 0; i < 3; i++) g.fillRect(x + 2 + i * 3, y + 2, 2, 2) }
const bars = (g, x, y, ink) => { g.fillStyle = ink; for (let i = 0; i < 4; i++) g.fillRect(x + i * 3, y + 5 - i * 1.5 | 0, 2, 7) ; g.clearRect(0, 0, 0, 0) }
const two = (n) => String(n).padStart(2, '0'), DAY = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
// 預設畫面：螢幕分頁的 ui 還沒接上時才看得到。給 now 才畫時間和日期，不給就只有底色和蝴蝶
export function outerLcd(now) { // 72x48 單色：亮青綠底光、深藍字
  const [c, g] = canvas(72, 48), ink = '#063d5c', soft = '#1fb9bf'; const k = g.createLinearGradient(0, 0, 0, 48); k.addColorStop(0, '#7dfff0'); k.addColorStop(1, '#2fe0dc'); g.fillStyle = k; g.fillRect(0, 0, 72, 48)
  if (!now) { fly(g, 20, 11, 3, ink, soft); return texture(c, true) }
  g.fillStyle = ink; for (let i = 0; i < 4; i++) g.fillRect(5 + i * 3, 9 - i * 2, 2, 2 + i * 2); battery(g, 55, 4, ink); g.fillStyle = soft; for (let x = 4; x < 68; x += 2) g.fillRect(x, 13, 1, 1)
  const t = two(now.getHours()) + ':' + two(now.getMinutes()); pix(g, t, 8, 17, soft, 2); pix(g, t, 7, 16, ink, 2); pix(g, two(now.getMonth() + 1) + '/' + two(now.getDate()), 7, 36, ink); fly(g, 51, 34, 1, ink, soft); return texture(c, true)
}
export function mainLcd(now) { // 104x136 少色：桃紅、粉、白、深紫，加一點水藍
  const W = 104, H = 136, [c, g] = canvas(W, H), ink = '#3a0d3f'
  const tone = ['#ff4fa3', '#ff7dbb', '#ffa9d2', '#ffd0e6', '#fff0f7'], bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = Math.max(0, Math.min(3.999, y / H * 3.6 + 0.48 * Math.sin(x / 26 + y / 40))), i = Math.floor(v); g.fillStyle = tone[v - i > (bayer[y % 4][x % 4] + 0.5) / 16 ? i + 1 : i]; g.fillRect(x, y, 1, 1) }
  const X = 66, Y = now ? 86 : 68; g.fillStyle = '#fff0f7'; for (const R of [30, 26]) for (let a = 0; a < 400; a++) { if (R === 26 && a % 16 > 8) continue; g.fillRect(Math.round(X + Math.cos(a / 400 * TAU) * R), Math.round(Y + Math.sin(a / 400 * TAU) * R), 1, 1) }
  fly(g, X - 16, Y - 13, 3, ink, '#5fe6ff'); fly(g, 14, Y - 6, 1, '#ffffff', '#ff4fa3'); fly(g, 23, Y + 12, 1, '#ffffff', '#5fe6ff')
  if (!now) return texture(c, true)
  g.fillStyle = '#fff0f7'; g.fillRect(0, 0, W, 11); g.fillStyle = ink; g.fillRect(0, 11, W, 1); for (let i = 0; i < 4; i++) g.fillRect(4 + i * 3, 7 - i * 2, 2, 2 + i * 2); battery(g, 88, 3, ink)
  const t = two(now.getHours()) + ':' + two(now.getMinutes()); pix(g, t, 9, 19, '#ffffff', 3); pix(g, t, 8, 18, ink, 3); pix(g, two(now.getMonth() + 1) + '/' + two(now.getDate()) + ' ' + DAY[now.getDay()], 9, 43, ink)
  g.fillStyle = ink; g.fillRect(0, H - 12, W, 12); pix(g, 'MENU', 4, H - 9, '#ffffff'); pix(g, 'MAIL', 77, H - 9, '#ffffff'); return texture(c, true)
}

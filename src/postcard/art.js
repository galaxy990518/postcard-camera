// 郵票和角落小花的圖案，全部用 Canvas 畫。座標以圖案中心為原點，大小用半徑控制
import { rng } from '../world/util.js'

const TAU = Math.PI * 2
const at = (c, x, y, rot, f) => { c.save(); c.translate(x, y); c.rotate(rot); f(); c.restore() }
const radial = (c, x, y, r0, r1, stops) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([k, v]) => g.addColorStop(k, v)); return g }

// 花瓣：從原點往 +x 長，half 是半張角，ruffle 是波浪邊
function petal(c, R, half, ruffle, r, point = 0) {
  const n = 28, seed = r() * 9
  c.beginPath(); c.moveTo(0, 0)
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1, a = t * half * (1 - 0.12 * Math.abs(t)), side = Math.abs(t) ** 2.6
    const len = R * (1 - side * 0.42 + point * (1 - Math.abs(t)) ** 2 + ruffle * Math.sin(t * 11 + seed) * (1 - side))
    c.lineTo(Math.cos(a) * len, Math.sin(a) * len)
  }
  c.closePath()
}
function veins(c, R, half, color, width, n = 7) {
  c.strokeStyle = color; c.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n * 2 - 1) * half * 0.8, L = R * (0.88 - Math.abs(a / half) * 0.25)
    c.lineWidth = width; c.beginPath(); c.moveTo(R * 0.12, 0); c.quadraticCurveTo(R * 0.45, Math.sin(a) * R * 0.3, Math.cos(a) * L, Math.sin(a) * L); c.stroke()
  }
}

export function leaf(c, x, y, L, W, rot, [light, mid, dark] = ['#8fd63a', '#2f9a35', '#0c5a30']) {
  at(c, x, y, rot, () => {
    const half = (s) => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * 0.2, s * W * 0.72, L * 0.62, s * W * 0.62, L, 0); c.quadraticCurveTo(L * 0.5, s * W * 0.06, 0, 0); c.closePath() }
    let g = c.createLinearGradient(0, -W * 0.5, 0, 0); g.addColorStop(0, light); g.addColorStop(1, mid); c.fillStyle = g; half(-1); c.fill()
    g = c.createLinearGradient(0, 0, 0, W * 0.5); g.addColorStop(0, mid); g.addColorStop(1, dark); c.fillStyle = g; half(1); c.fill()
    c.strokeStyle = 'rgba(235,255,190,.75)'; c.lineCap = 'round'; c.lineWidth = Math.max(1, W * 0.045)
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.5, W * 0.03, L * 0.96, 0); c.stroke()
    c.globalAlpha = 0.4; c.lineWidth *= 0.7
    for (let i = 1; i < 6; i++) for (const s of [-1, 1]) { const t = i / 6.4; c.beginPath(); c.moveTo(L * t, W * 0.02); c.quadraticCurveTo(L * (t + 0.08), s * W * 0.16, L * (t + 0.15), s * W * 0.36 * Math.sin(Math.PI * Math.min(1, t + 0.12))); c.stroke() }
  })
}

export function orange(c, x, y, R, r) {
  at(c, x, y, 0, () => {
    c.fillStyle = radial(c, -R * 0.35, -R * 0.4, R * 0.05, R * 1.45, [[0, '#ffc246'], [0.35, '#ff9a12'], [0.72, '#fb7404'], [1, '#c94600']])
    c.beginPath(); c.ellipse(0, 0, R, R * 0.95, 0, 0, TAU); c.fill()
    c.save(); c.clip() // 橘皮小坑
    for (let i = 0; i < 150; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.96, X = Math.cos(a) * d, Y = Math.sin(a) * d, s = R * 0.016 * (0.7 + r()); c.fillStyle = 'rgba(190,60,0,.28)'; c.beginPath(); c.arc(X, Y, s, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,225,140,.34)'; c.beginPath(); c.arc(X - s * 0.7, Y - s * 0.7, s * 0.7, 0, TAU); c.fill() }
    c.restore()
    c.fillStyle = radial(c, -R * 0.4, -R * 0.45, 0, R * 0.42, [[0, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]); c.beginPath(); c.arc(-R * 0.4, -R * 0.45, R * 0.42, 0, TAU); c.fill()
    c.fillStyle = '#2d7a2a'; for (let i = 0; i < 5; i++) at(c, 0, -R * 0.84, (i / 5) * TAU + 0.3, () => { c.beginPath(); c.ellipse(R * 0.09, 0, R * 0.1, R * 0.04, 0, 0, TAU); c.fill() })
  })
}

export function blossom(c, x, y, R, rot, r) {
  at(c, x, y, rot, () => {
    for (let i = 0; i < 5; i++) at(c, 0, 0, (i / 5) * TAU, () => {
      c.shadowColor = 'rgba(40,30,90,.28)'; c.shadowBlur = R * 0.12
      c.fillStyle = radial(c, 0, 0, R * 0.1, R * 1.05, [[0, '#e9efc4'], [0.3, '#ffffff'], [0.8, '#ffffff'], [1, '#f1e8f2']]); petal(c, R * 0.86, 0.46, 0.012, r, 0.2); c.fill(); c.shadowBlur = 0
      veins(c, R * 0.9, 0.42, 'rgba(150,140,185,.28)', R * 0.018, 3)
    })
    for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + r() * 0.2, d = R * (0.2 + r() * 0.12); c.strokeStyle = '#f3e58a'; c.lineWidth = R * 0.035; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); c.stroke(); c.fillStyle = '#ffb400'; c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, R * 0.052, 0, TAU); c.fill() }
    c.fillStyle = '#c4d84a'; c.beginPath(); c.arc(0, 0, R * 0.09, 0, TAU); c.fill()
  })
}

export function hibiscus(c, x, y, R, rot, r) {
  at(c, x, y, rot, () => {
    for (let i = 0; i < 5; i++) at(c, 0, 0, (i / 5) * TAU, () => {
      c.shadowColor = 'rgba(110,0,50,.4)'; c.shadowBlur = R * 0.1
      c.fillStyle = radial(c, 0, 0, R * 0.05, R, [[0, '#7d0034'], [0.2, '#d3064f'], [0.5, '#ff2f7e'], [0.85, '#ff66a2'], [1, '#ff94bf']]); petal(c, R, 0.72, 0.035, r); c.fill(); c.shadowBlur = 0
      veins(c, R, 0.62, 'rgba(170,0,70,.34)', R * 0.014)
    })
    at(c, 0, 0, -0.85 - rot, () => { // 花蕊
      const g = c.createLinearGradient(0, 0, R * 0.8, 0); g.addColorStop(0, '#d3064f'); g.addColorStop(1, '#ffd98a'); c.strokeStyle = g; c.lineWidth = R * 0.075; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(R * 0.4, R * 0.08, R * 0.78, -R * 0.02); c.stroke()
      for (let i = 0; i < 26; i++) { const t = 0.42 + 0.36 * r(), s = (r() - 0.5) * 0.26; c.fillStyle = i % 3 ? '#ffd21f' : '#fff0a0'; c.beginPath(); c.arc(R * t, R * (0.02 + s), R * 0.035, 0, TAU); c.fill() }
      for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.7; c.fillStyle = '#e3123f'; c.beginPath(); c.arc(R * (0.8 + Math.cos(a) * 0.1), R * (-0.02 + Math.sin(a) * 0.1), R * 0.035, 0, TAU); c.fill() }
    })
  })
}

export function lemon(c, x, y, R, rot) {
  at(c, x, y, rot, () => {
    c.fillStyle = '#f2b600'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill()
    c.fillStyle = '#ffdf2e'; c.beginPath(); c.arc(-R * 0.02, -R * 0.02, R * 0.96, 0, TAU); c.fill()
    c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(0, 0, R * 0.86, 0, TAU); c.fill()
    for (let i = 0; i < 9; i++) at(c, 0, 0, (i / 9) * TAU, () => {
      c.fillStyle = radial(c, 0, 0, R * 0.1, R * 0.8, [[0, '#fff08a'], [0.6, '#ffe02a'], [1, '#ffc800']]); const a = Math.PI / 9 * 0.84
      c.beginPath(); c.moveTo(R * 0.12, 0); c.lineTo(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7); c.quadraticCurveTo(R * 0.86, 0, Math.cos(a) * R * 0.7, -Math.sin(a) * R * 0.7); c.closePath(); c.fill()
      c.strokeStyle = 'rgba(255,255,235,.8)'; c.lineWidth = R * 0.02; for (const k of [-0.12, 0.02, 0.14]) { c.beginPath(); c.moveTo(R * 0.34, k * R * 0.4); c.lineTo(R * 0.62, k * R); c.stroke() }
    })
  })
}

export function poppy(c, x, y, R, rot, r) {
  at(c, x, y, rot, () => {
    for (const [n, k, off] of [[4, 1, 0], [4, 0.84, Math.PI / 4]]) for (let i = 0; i < n; i++) at(c, 0, 0, (i / n) * TAU + off, () => {
      c.shadowColor = 'rgba(15,0,90,.45)'; c.shadowBlur = R * 0.1
      c.fillStyle = radial(c, 0, 0, R * 0.08, R * k, [[0, '#4a2fc4'], [0.3, '#2450ee'], [0.75, '#4f86ff'], [1, '#9cc3ff']]); petal(c, R * k, 0.86, 0.04, r); c.fill(); c.shadowBlur = 0
      veins(c, R * k, 0.72, 'rgba(20,20,150,.3)', R * 0.014)
    })
    for (let i = 0; i < 34; i++) { const a = r() * TAU, d = R * (0.24 + r() * 0.16); c.strokeStyle = 'rgba(255,190,70,.9)'; c.lineWidth = R * 0.014; c.beginPath(); c.moveTo(Math.cos(a) * R * 0.1, Math.sin(a) * R * 0.1); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); c.stroke(); c.fillStyle = i % 3 ? '#ffa51f' : '#ffd75a'; c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, R * 0.034, 0, TAU); c.fill() }
    c.fillStyle = radial(c, -R * 0.04, -R * 0.05, 0, R * 0.17, [[0, '#eaf58a'], [1, '#7ca62c']]); c.beginPath(); c.arc(0, 0, R * 0.15, 0, TAU); c.fill()
    c.strokeStyle = '#4f7a1c'; c.lineWidth = R * 0.016; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * R * 0.12, Math.sin(a) * R * 0.12); c.stroke() }
  })
}

function star(c, x, y, R, rot, color = '#ffe04a') {
  at(c, x, y, rot, () => {
    c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, d = i % 2 ? R * 0.46 : R; c.lineTo(Math.cos(a) * d, Math.sin(a) * d) } c.closePath()
    c.fillStyle = c.strokeStyle = color; c.lineWidth = R * 0.24; c.stroke(); c.fill()
  })
}

// 郵票裡的圖（w×h，原點在左上）
export const STAMP = {
  orchard(c, w, h) {
    const r = rng(12); c.fillStyle = radial(c, w * 0.4, h * 0.35, 0, h, [[0, '#2f5bff'], [0.6, '#0a2bdc'], [1, '#061a96']]); c.fillRect(0, 0, w, h)
    leaf(c, w * 0.50, h * 0.40, w * 0.60, w * 0.30, -0.62); leaf(c, w * 0.42, h * 0.42, w * 0.50, w * 0.27, -2.45); leaf(c, w * 0.30, h * 0.70, w * 0.42, w * 0.2, 2.5); leaf(c, w * 0.78, h * 0.62, w * 0.36, w * 0.2, 0.35)
    orange(c, w * 0.53, h * 0.58, w * 0.315, r); blossom(c, w * 0.27, h * 0.32, w * 0.235, 0.3, r); blossom(c, w * 0.80, h * 0.83, w * 0.185, 1, r)
  },
  island(c, w, h) {
    const r = rng(5), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#04a5b8'); g.addColorStop(0.6, '#27cdc8'); g.addColorStop(1, '#8ff0dc'); c.fillStyle = g; c.fillRect(0, 0, w, h)
    leaf(c, w * 0.52, h * 0.50, w * 0.62, w * 0.30, -1.05); leaf(c, w * 0.40, h * 0.50, w * 0.60, w * 0.28, -2.75); leaf(c, w * 0.50, h * 0.62, w * 0.56, w * 0.27, 2.35)
    lemon(c, w * 0.75, h * 0.76, w * 0.275, 0.2); hibiscus(c, w * 0.43, h * 0.45, w * 0.40, 0.25, r)
  },
  sunset(c, w, h) {
    const r = rng(9), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a12a0'); g.addColorStop(0.5, '#e01f92'); g.addColorStop(1, '#ff8a5e'); c.fillStyle = g; c.fillRect(0, 0, w, h)
    star(c, w * 0.80, h * 0.14, w * 0.095, 0.2); star(c, w * 0.20, h * 0.12, w * 0.055, -0.2, '#fff3b0'); star(c, w * 0.52, h * 0.075, w * 0.035, 0, '#fff3b0'); star(c, w * 0.13, h * 0.86, w * 0.065, 0.3); star(c, w * 0.9, h * 0.36, w * 0.035, 0, '#fff3b0')
    const green = ['#a6d84a', '#3a8f3c', '#154f38']; leaf(c, w * 0.55, h * 0.62, w * 0.46, w * 0.24, 0.75, green); leaf(c, w * 0.42, h * 0.66, w * 0.42, w * 0.22, 2.3, green)
    poppy(c, w * 0.50, h * 0.53, w * 0.41, 0.3, r)
  },
}
// 左下角的小花，跨在照片邊上；原點在花心
export const SPRIG = {
  orchard(c, s) { const r = rng(3); leaf(c, 0, 0, s * 1.25, s * 0.55, -0.35); leaf(c, 0, 0, s * 1.1, s * 0.5, 2.75); leaf(c, 0, 0, s * 0.95, s * 0.44, 1.0); blossom(c, 0, 0, s * 0.8, 0.2, r) },
  island(c, s) { const r = rng(4); leaf(c, 0, 0, s * 1.35, s * 0.55, -0.3); leaf(c, 0, 0, s * 1.2, s * 0.5, 2.8); leaf(c, 0, 0, s * 1.1, s * 0.46, 0.95); hibiscus(c, 0, 0, s * 0.86, 0.5, r) },
  sunset(c, s) { const r = rng(6), g = ['#a6d84a', '#3a8f3c', '#154f38']; leaf(c, 0, 0, s * 1.3, s * 0.5, -0.25, g); leaf(c, 0, 0, s * 1.2, s * 0.48, 2.7, g); poppy(c, 0, 0, s * 0.84, 0.2, r); star(c, s * 0.86, s * 0.74, s * 0.16, 0.2, '#ffc21a') },
}

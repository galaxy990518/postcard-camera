// 千禧花束的造型：充氣的花、愛心、蝴蝶結、星星、蝴蝶、櫻桃、泡泡。果凍為主，鉻只當點綴。約定和 species.js 一樣：原點接在莖上、+Z 朝外、+Y 朝上
import * as THREE from 'three'
import { clamp, mix, smooth, col, grid, merge, blob, tube, bez, V } from './util.js'

const CHROME = '#ffffff', TAU = Math.PI * 2
export const C = { pink: '#ff25b4', hot: '#ff1098', cyan: '#28c8ff', blue: '#2f6bff', lime: '#b4ff1e', lilac: '#a56bff', pearl: '#ffd9f4', chrome: CHROME, red: '#ff1478' }
// 上色：kind 0 鉻、1 果凍、2 珍珠；flap 是翅膀的左右
const skin = (g, color, kind = 1, flap = 0) => { const k = col(color), a = g.attributes, n = a.position.count; for (let i = 0; i < n; i++) { a.color.setXYZ(i, k.r, k.g, k.b); a.aThin.setX(i, kind); a.uv.setXY(i, flap, 0) } return g }
// 充氣：把平面輪廓吹成氣球。中間先是圓的，越外面越像輪廓
function puff(outline, T, { nu = 40, nv = 16, c = [0, 0], soft = 0.62, round = 0.95, warp } = {}) {
  let mean = 0; for (let i = 0; i < 24; i++) { const [x, y] = outline(i / 24); mean += Math.hypot(x - c[0], y - c[1]) / 24 }
  return grid(nu, nv, (u, v, o) => {
    const ph = v * Math.PI, rho = Math.pow(Math.sin(ph), soft), [x, y] = outline(1 - u), w = smooth(0, round, rho), a = Math.atan2(y - c[1], x - c[0])
    o.p.set(c[0] + mix(Math.cos(a) * mean, x - c[0], w) * rho, c[1] + mix(Math.sin(a) * mean, y - c[1], w) * rho, Math.cos(ph) * T); warp?.(o.p)
  }, true)
}
const starLine = (R) => (u) => { const t = u * TAU + Math.PI / 2, r = R * (0.5 + 0.5 * Math.pow((Math.cos(5 * (t - Math.PI / 2)) + 1) / 2, 1.25)); return [Math.cos(t) * r, Math.sin(t) * r] }
// 愛心的凹口填淺一點，才像氣球
const heartLine = (R) => (u) => { const t = u * TAU, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.6 * Math.exp(-((Math.min(t, TAU - t) / 0.34) ** 2)); return [-x / 16 * R, (y + 2.5) / 16 * R] }
const closed = (pts) => { const k = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), true, 'centripetal'), p = V(0, 0, 0); return (u) => { k.getPoint(((u % 1) + 1) % 1, p); return [p.x, p.y] } }
const ccw = (f) => { let a = 0, p = f(0); for (let i = 1; i <= 32; i++) { const q = f(i / 32); a += p[0] * q[1] - q[0] * p[1]; p = q } return a > 0 ? f : (u) => f(1 - u) }
const CORD = '#b98cff'
const stick = (len, r) => skin(tube(bez(V(0, 0, -0.02), V(len * 0.12, 0, len * 0.35), V(len * 0.08, 0, len * 0.75), V(0, 0, len), 6), r, CORD, { sides: 7 }), CORD, 1)

export function star({ L = 0.3, color = CHROME, kind = 1, stalk = 0.5, low = false }) {
  const S = L * stalk, g = puff(starLine(L), L * 0.34, { nu: low ? 30 : 60, nv: low ? 10 : 18 }); g.translate(0, 0, S + L * 0.2)
  return { gel: merge([skin(g, color, kind), stick(S, L * 0.045)]), reach: L }
}
export function heart({ L = 0.3, color = C.pink, kind = 1, stalk = 0.5, low = false }) {
  const S = L * stalk, g = puff(ccw(heartLine(L)), L * 0.46, { nu: low ? 28 : 56, nv: low ? 10 : 20, soft: 0.7 }); g.translate(0, 0, S + L * 0.3)
  return { gel: merge([skin(g, color, kind), stick(S, L * 0.045)]), reach: L }
}
// 充氣花：胖胖的花瓣一片擠一片，珍珠花心
export function flower({ L = 0.4, color = C.pink, core = C.chrome, count = 5, low = false, big = L > 0.5 }) {
  const wide = 0.62 * Math.sin(Math.PI / count) * 1.22, list = Array.from({ length: count }, (_, i) => {
    const line = (u) => { const t = u * TAU, x = Math.cos(t), y = Math.sin(t); return [L * (0.56 + 0.44 * x), L * wide * y * (1 + 0.26 * x)] }
    const g = puff(line, L * 0.27, { nu: low ? 14 : big ? 48 : 32, nv: low ? 8 : big ? 26 : 18, c: [L * 0.6, 0], soft: 0.72, round: 0.6, warp: (p) => { p.z += 0.14 * p.x * p.x / L } })
    g.rotateZ(Math.PI / 2 + i / count * TAU); g.translate(0, 0, L * 0.2); return skin(g, color, 1)
  })
  list.push(skin(blob(V(0, 0, L * 0.33), L * 0.27, core, { scale: [1, 1, 1], w: low ? 14 : 36, h: low ? 9 : 22 }), core, 2), stick(L * 0.14, L * 0.05))
  return { gel: merge(list), reach: L * 0.95 }
}
const oval = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]
// 輪廓點 → 左右各一片充氣片；k 是縮放，dx 往外移
function pair(L, pts, T, k, dx, o) {
  const [cx, cy] = oval(pts), line = closed(pts)
  return [1, -1].map((side) => puff(ccw((u) => { const [x, y] = line(u); return [side * L * (cx + dx + (x - cx) * k), L * (cy + (y - cy) * k)] }), L * T, { ...o, c: [side * L * (cx + dx), L * cy] }))
}
// 充氣蝴蝶結
const LOOP = [[0.04, 0.12], [0.34, 0.4], [0.74, 0.56], [1.0, 0.4], [1.06, 0.02], [0.98, -0.34], [0.7, -0.42], [0.32, -0.26], [0.04, -0.1]], TAIL = [[0.02, 0.02], [0.2, -0.06], [0.46, -0.42], [0.66, -0.82], [0.5, -0.94], [0.26, -0.92], [0.12, -0.6], [0.02, -0.25]]
export function bow({ L = 0.4, color = C.cyan, knot = color, low = false }) {
  const nu = low ? 18 : 40, nv = low ? 8 : 20, list = [
    ...pair(L, LOOP, 0.3, 1, 0, { nu, nv, soft: 0.7, round: 0.7, warp: (p) => { const x = Math.abs(p.x) / L, y = p.y / L; p.z *= 0.45 + 0.6 * smooth(0, 0.6, x); p.z -= L * 0.1 * Math.exp(-((y - 0.05 * x) ** 2) / (0.004 + 0.02 * x)) * (1 - smooth(0.25, 0.8, x)) * Math.sign(p.z) } }),
    ...pair(L, TAIL, 0.13, 1, 0, { nu, nv: Math.round(nv * 0.7), soft: 0.65, round: 0.6, warp: (p) => { p.z -= L * 0.06 } }),
  ].map((g) => skin(g, color, 1))
  list.push(skin(blob(V(0, L * 0.02, L * 0.06), L * 0.2, knot, { scale: [0.95, 1.15, 1.15], w: low ? 12 : 28, h: low ? 8 : 18 }), knot, 1))
  const g = merge(list); g.translate(0, 0, L * 0.22); return { gel: merge([g, stick(L * 0.2, L * 0.05)]), reach: L }
}
// 果凍蝴蝶：珍珠邊、果凍翅膀，胖一點、圓一點
const UPPER = [[0.03, 0.05], [0.14, 0.36], [0.42, 0.68], [0.76, 0.76], [0.98, 0.56], [0.94, 0.24], [0.64, 0.02], [0.28, -0.04]], LOWER = [[0.04, -0.02], [0.36, -0.06], [0.66, -0.16], [0.76, -0.4], [0.6, -0.62], [0.36, -0.64], [0.18, -0.46], [0.08, -0.2]]
export function butterfly({ L = 0.4, a = C.pink, b = C.lilac, low = false, stalk = 0.16 }) {
  const nu = low ? 18 : 40, nv = low ? 6 : 12, list = []
  for (const [pts, hue] of [[UPPER, a], [LOWER, b]]) {
    pair(L, pts, 0.07, 1, 0, { nu, nv, soft: 0.5, round: 0.5 }).forEach((g, i) => list.push(skin(g, C.chrome, 2, i ? -1 : 1)))
    pair(L, pts, 0.13, 0.76, 0.02, { nu, nv, soft: 0.66, round: 0.6 }).forEach((g, i) => list.push(skin(g, hue, 1, i ? -1 : 1)))
  }
  list.push(skin(blob(V(0, 0, L * 0.04), L * 0.095, C.chrome, { scale: [1, 3.2, 1], w: low ? 8 : 18, h: low ? 8 : 20 }), C.chrome, 2), skin(blob(V(0, L * 0.34, L * 0.05), L * 0.12, C.chrome, { w: low ? 8 : 18, h: low ? 6 : 14 }), C.chrome, 2))
  for (const s of [1, -1]) list.push(skin(tube(bez(V(s * L * 0.03, L * 0.4, L * 0.05), V(s * L * 0.06, L * 0.56, L * 0.1), V(s * L * 0.14, L * 0.66, L * 0.12), V(s * L * 0.22, L * 0.66, L * 0.1), low ? 4 : 10), L * 0.018, C.chrome, { sides: 6 }), C.chrome, 2), skin(blob(V(s * L * 0.22, L * 0.66, L * 0.1), L * 0.05, a, { w: 10, h: 7 }), a, 1))
  const g = merge(list); g.translate(0, 0, L * stalk); return { gel: g, reach: L * 0.9 }
}
export function cherry({ r = 0.2, color = C.red, stalk = 1.5 }) { // 一對櫻桃，往 +Z 垂
  const list = [], S = r * stalk
  for (const [x, y, d, k] of [[-0.95, 0.1, 1, 1], [0.85, -0.25, 1.35, 0.94]]) {
    const R = r * k, z = S * d + R, g = grid(36, 22, (u, v, o) => { const th = u * TAU, ph = v * Math.PI, dip = 0.24 * Math.exp(-ph * ph * 7), rr = R * (1 - dip); o.p.set(x * r + Math.sin(ph) * Math.cos(th) * rr, y * r + Math.sin(ph) * Math.sin(th) * rr, z - Math.cos(ph) * rr) }, true)
    list.push(skin(g, color, 1), skin(tube(bez(V(0, 0, 0), V(x * r * 0.15, 0, S * d * 0.4), V(x * r * 0.9, y * r, S * d * 0.55), V(x * r, y * r, z - R * 0.72), 10), r * 0.07, C.lime, { sides: 7 }), '#7be03a', 1))
  }
  return { gel: merge(list), reach: r * 1.9 }
}
export const bead = ({ r = 0.08, color = CHROME, kind = 1, stalk = 0.1 }) => ({ gel: merge([skin(blob(V(0, 0, r * (stalk + 1)), r, color, { w: 40, h: 26 }), color, kind)]), reach: r })
export const bubble = ({ r = 0.12 }) => ({ film: skin(blob(V(0, 0, r * 1.1), r, CHROME, { w: 24, h: 16 }), CHROME, 1), reach: r })
// 葉子：長度 1 的充氣葉，往下彎一點
export function pad({ w = 0.2, T = 0.075, curl = 0.25, kind = 1 }) {
  const line = (u) => { const t = u * TAU, y = (1 - Math.cos(t)) / 2; return [w * Math.sin(t) * (1.15 - 0.35 * y) * (y > 0.5 ? Math.pow(clamp((1 - y) * 2), 0.18) : 1), 0.06 + y * 0.94] }
  const g = puff(ccw(line), T, { nu: 22, nv: 10, c: [0, 0.5], soft: 0.6, round: 0.7, warp: (p) => { p.z -= 0.16 * p.y - curl * p.y * p.y + Math.sqrt(p.x * p.x + 4e-4) * 0.35 } }); g.rotateX(Math.PI / 2)
  return merge([skin(g, CHROME, kind), skin(tube([V(0, 0, 0), V(0, 0.005, 0.05), V(0, 0.015, 0.1)], 0.018, CORD, { sides: 5 }), CORD, 1)])
}
export const drops = () => [star({ L: 0.62, stalk: 0, low: true }), heart({ L: 0.55, stalk: 0, low: true, color: CHROME })].map((x) => { x.gel.translate(0, 0, -0.15); return x.gel })

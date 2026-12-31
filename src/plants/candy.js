// 千禧花束的造型：銀框透明翅膀的蝴蝶、四角星、膠囊、銀星、星星掛墜。材質和丙手機、相機同一套。約定和 species.js 一樣：原點接在莖上、+Z 朝外、+Y 朝上
import * as THREE from 'three'
import { mix, smooth, col, grid, merge, blob, tube, bez, V } from './util.js'

const CHROME = '#ffffff', TAU = Math.PI * 2
export const C = { pink: '#ff1f96', hot: '#ff0a86', cyan: '#12c4ff', blue: '#1f7dff', white: '#ffffff', chrome: CHROME }
// 上色：kind 0 鉻、1 果凍、2 銀漆、3 透明窗（看得到裡面的線路）；flap 是翅膀的左右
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
// 四角星：四個尖，中間收進去
const sparkLine = (R, e = 0.7) => (u) => { const t = u * TAU, r = R * (Math.abs(Math.cos(t)) ** e + Math.abs(Math.sin(t)) ** e) ** (-1 / e); return [Math.cos(t) * r, Math.sin(t) * r] }
const closed = (pts) => { const k = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), true, 'centripetal'), p = V(0, 0, 0); return (u) => { k.getPoint(((u % 1) + 1) % 1, p); return [p.x, p.y] } }
const ccw = (f) => { let a = 0, p = f(0); for (let i = 1; i <= 32; i++) { const q = f(i / 32); a += p[0] * q[1] - q[0] * p[1]; p = q } return a > 0 ? f : (u) => f(1 - u) }
const stick = (len, r) => skin(tube(bez(V(0, 0, -0.02), V(len * 0.12, 0, len * 0.35), V(len * 0.08, 0, len * 0.75), V(0, 0, len), 6), r, CHROME, { sides: 7 }), CHROME, 2)

// 銀框＋中間一片透明窗：星星類共用
const framed = (line, L, color, low, T = 0.2) => { const nu = low ? 30 : 64, nv = low ? 8 : 14; return [skin(puff(line(L), L * T, { nu, nv, soft: 0.5, round: 0.6 }), CHROME, 2), skin(puff(line(L * 0.74), L * T * 1.5, { nu, nv, soft: 0.62, round: 0.7 }), color, 3)] }
export function star({ L = 0.3, color, stalk = 0.5, low = false }) { // 沒給顏色就是整顆鉻
  const S = L * stalk, list = color ? framed(starLine, L, color, low) : [skin(puff(starLine(L), L * 0.34, { nu: low ? 30 : 60, nv: low ? 10 : 18 }), CHROME, 0)]
  for (const g of list) g.translate(0, 0, S + L * 0.2); return { gel: merge([...list, stick(S, L * 0.045)]), reach: L }
}
export function spark({ L = 0.3, color, stalk = 0.5, low = false }) {
  const S = L * stalk, list = color ? framed(sparkLine, L, color, low, 0.17) : [skin(puff(sparkLine(L, 0.6), L * 0.24, { nu: low ? 32 : 64, nv: low ? 8 : 16, soft: 0.8 }), CHROME, 0)]
  for (const g of list) g.translate(0, 0, S + L * 0.2); return { gel: merge([...list, stick(S, L * 0.045)]), reach: L * 0.8 }
}
// 沿 z 軸車出來的零件：[半徑, z] 一路連過去
const turned = (pts, nu, nv) => { const c = new THREE.CatmullRomCurve3(pts.map(([r, z]) => V(r, z, 0)), false, 'centripetal'), p = V(0, 0, 0); return grid(nu, nv, (u, v, o) => { c.getPoint(v, p); const t = u * TAU, r = v === 0 || v === 1 ? 0 : Math.max(0, p.x); o.p.set(r * Math.cos(t), r * Math.sin(t), p.y) }, true) }
// 膠囊：中間透明、兩頭銀蓋、兩圈鉻，橫躺著，裡面有一顆小銀星
export function pill({ L = 0.4, color = C.pink, low = false, stalk = 0.3 }) {
  const nu = low ? 16 : 40, nv = low ? 14 : 34, r = L * 0.36, list = [skin(turned([[0, -0.62], [0.99, -0.62], [1, -0.5], [1, 0], [1, 0.5], [0.99, 0.62], [0, 0.62]].map(([x, z]) => [x * r, z * L]), nu, nv), color, 3)]
  for (const s of [1, -1]) list.push(skin(blob(V(0, 0, s * L * 0.6), r * 1.05, CHROME, { w: nu, h: low ? 10 : 24 }), CHROME, 2), skin(grid(nu, 8, (u, v, o) => { const t = u * TAU, h = v * TAU; o.p.set((r * 1.03 + Math.cos(h) * L * 0.035) * Math.cos(t), (r * 1.03 + Math.cos(h) * L * 0.035) * Math.sin(t), s * L * 0.5 + Math.sin(h) * L * 0.045) }, true), CHROME, 0))
  const g = merge(list); g.rotateY(Math.PI / 2); g.rotateZ(0.5); g.translate(0, 0, r + L * stalk); return { gel: merge([g, stick(L * stalk, L * 0.05)]), reach: L * 0.95 }
}
const oval = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]
// 輪廓點 → 左右各一片充氣片；k 是縮放，dx 往外移
function pair(L, pts, T, k, dx, o) {
  const [cx, cy] = oval(pts), line = closed(pts)
  return [1, -1].map((side) => puff(ccw((u) => { const [x, y] = line(u); return [side * L * (cx + dx + (x - cx) * k), L * (cy + (y - cy) * k)] }), L * T, { ...o, c: [side * L * (cx + dx), L * cy] }))
}
// 蝴蝶：銀漆翅框、透明翅膀看得到線路、鉻的身體。上翅尖、下翅拖一條小尾巴
const UPPER = [[0.03, 0.04], [0.1, 0.34], [0.36, 0.7], [0.74, 0.92], [1.06, 0.86], [1.04, 0.56], [0.86, 0.24], [0.56, 0.04], [0.24, -0.02]], LOWER = [[0.03, -0.02], [0.32, -0.05], [0.62, -0.12], [0.76, -0.34], [0.66, -0.58], [0.6, -0.86], [0.46, -0.92], [0.38, -0.7], [0.2, -0.46], [0.08, -0.2]]
export function butterfly({ L = 0.4, a = C.pink, b = a, low = false, stalk = 0.16, bare = false }) {
  const nu = low ? 20 : 48, nv = low ? 6 : 10, list = []
  for (const [pts, hue, k] of [[UPPER, a, 0.8], [LOWER, b, 0.74]]) {
    if (!bare) pair(L, pts, 0.055, 1, 0, { nu, nv, soft: 0.36, round: 0.3 }).forEach((g, i) => list.push(skin(g, CHROME, 2, i ? -1 : 1)))
    pair(L, pts, bare ? 0.1 : 0.085, bare ? 1 : k, bare ? 0 : 0.012, { nu, nv, soft: 0.45, round: 0.4 }).forEach((g, i) => list.push(skin(g, hue, bare ? 1 : 3, i ? -1 : 1)))
  }
  if (!bare) for (const s of [1, -1]) list.push(skin(blob(V(s * L * 0.93, L * 0.76, 0), L * 0.05, CHROME, { w: 12, h: 8 }), CHROME, 0, s)) // 翅尖一顆鉚釘
  list.push(skin(blob(V(0, L * 0.02, L * 0.04), L * 0.075, CHROME, { scale: [1, 4.4, 1], w: low ? 8 : 18, h: low ? 8 : 20 }), CHROME, 0), skin(blob(V(0, L * 0.4, L * 0.05), L * 0.1, CHROME, { w: low ? 8 : 18, h: low ? 6 : 14 }), CHROME, 0))
  if (!low) for (const s of [1, -1]) list.push(skin(tube(bez(V(s * L * 0.03, L * 0.46, L * 0.05), V(s * L * 0.05, L * 0.66, L * 0.1), V(s * L * 0.16, L * 0.8, L * 0.12), V(s * L * 0.28, L * 0.8, L * 0.1), 10), L * 0.016, CHROME, { sides: 6 }), CHROME, 0), skin(blob(V(s * L * 0.28, L * 0.8, L * 0.1), L * 0.04, CHROME, { w: 10, h: 7 }), CHROME, 0))
  const g = merge(list); g.translate(0, 0, L * stalk); return { gel: g, reach: L * 0.95 }
}
export function charm({ r = 0.2, color = C.pink, stalk = 1.5 }) { // 兩條銀線，一條掛透明星星、一條掛銀球，往 +Z 垂；+Y 朝觀眾
  const list = [], S = r * stalk
  for (const [x, d, kind] of [[-0.75, 1.25, 'star'], [0.8, 0.9, 'ball']]) {
    const z = S * d; list.push(skin(tube(bez(V(0, 0, 0), V(x * r * 0.15, 0, z * 0.4), V(x * r, 0, z * 0.5), V(x * r, 0, z), 10), r * 0.055, CHROME, { sides: 7 }), CHROME, 0))
    if (kind === 'ball') { list.push(skin(blob(V(x * r, 0, z + r * 0.55), r * 0.6, CHROME, { w: 32, h: 20 }), CHROME, 2)); continue }
    for (const g of framed(starLine, r * 1.35, color, false, 0.24)) { g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); g.translate(x * r, 0, z + r * 1.2); list.push(g) }
  }
  return { gel: merge(list), reach: r * 1.9 }
}
export const bead = ({ r = 0.08, color = CHROME, kind = 1, stalk = 0.1 }) => ({ gel: merge([skin(blob(V(0, 0, r * (stalk + 1)), r, color, { w: 40, h: 26 }), color, kind)]), reach: r })
export const bubble = ({ r = 0.12 }) => ({ film: skin(blob(V(0, 0, r * 1.1), r, CHROME, { w: 24, h: 16 }), CHROME, 1), reach: r })
export const mini = ({ r = 0.1 }) => { const g = skin(puff(sparkLine(r, 0.6), r * 0.24, { nu: 40, nv: 8, soft: 0.8 }), CHROME, 0); g.translate(0, 0, r * 0.5); return { gel: g, reach: r } }
// 掉落的小物：四角星、小蝴蝶
export const drops = () => [spark({ L: 0.66, stalk: 0, low: true, color: CHROME }), butterfly({ L: 0.62, stalk: 0, low: true, bare: true, a: CHROME })].map((x) => { x.gel.translate(0, 0, -0.1); return x.gel })

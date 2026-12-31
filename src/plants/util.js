// 共用小工具：固定種子亂數、雜訊、幾何拼接
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  f.range = (lo, hi) => lo + (hi - lo) * f()
  f.sign = () => (f() < 0.5 ? -1 : 1)
  return f
}
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295 * 2 - 1 }
export function noise(x, y = 0, seed = 1) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  return mix(mix(hash(xi, yi, seed), hash(xi + 1, yi, seed), u), mix(hash(xi, yi + 1, seed), hash(xi + 1, yi + 1, seed), u), v)
}
export const col = (c) => (c.isColor ? c : new THREE.Color(c))

// 三級細緻度共用同一批頂點，只是索引不同：[全部, 約一半, 約四分之一]。最後全接成一條索引，切換時只改繪製範圍
const TIERS = [[1, 1], [0.75, 0.67], [0.5, 0.5]]
const pick = (n, k, min) => { const m = Math.min(n, Math.max(min, Math.round(n * k))); return Array.from({ length: m + 1 }, (_, i) => Math.round(i / m * n)) }
export const gridIndex = (nu, nv, [minU, minV] = [2, 1], flip = false, tiers = TIERS) => tiers.map(([ku, kv]) => {
  const U = pick(nu, ku, minU), W = pick(nv, kv, minV), ix = []
  for (let j = 0; j < W.length - 1; j++) for (let i = 0; i < U.length - 1; i++) { const r = W[j] * (nu + 1), s = W[j + 1] * (nu + 1), a = r + U[i], b = r + U[i + 1], c = s + U[i], d = s + U[i + 1]; flip ? ix.push(a, d, b, a, c, d) : ix.push(a, b, d, a, d, c) }
  return ix
})
// 接成一條索引；回傳的幾何預設畫最細的那級
export function pack(g) {
  if (g.userData.ranges) return g
  const list = g.userData.ix, all = []; g.userData = { ranges: list.map((ix) => { const start = all.length; for (const i of ix) all.push(i); return [start, ix.length] }) }
  g.setIndex(all); g.setDrawRange(...g.userData.ranges[0]); return g
}
// 由格點函式做出曲面：fn(i, j, 目標) 填 pos/uv/color/thin
export function grid(nu, nv, fn, closed = false, min = closed ? [6, 2] : [2, 2]) {
  const n = (nu + 1) * (nv + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), color = new Float32Array(n * 3), thin = new Float32Array(n), ix = gridIndex(nu, nv, min)
  const o = { p: new THREE.Vector3(), u: 0, v: 0, c: new THREE.Color(1, 1, 1), thin: 0 }
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    o.c.setRGB(1, 1, 1); o.thin = 0; o.u = i / nu; o.v = j / nv
    fn(i / nu, j / nv, o)
    o.p.toArray(pos, k * 3); uv[k * 2] = o.u; uv[k * 2 + 1] = o.v; color[k * 3] = o.c.r; color[k * 3 + 1] = o.c.g; color[k * 3 + 2] = o.c.b; thin[k] = o.thin
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.setAttribute('aThin', new THREE.BufferAttribute(thin, 1))
  g.setIndex(ix[0]); g.computeVertexNormals(); g.userData = { ix }
  if (closed) { // 繞一圈的曲面：接縫和兩端的法線要接起來
    const N = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), P = g.attributes.position
    for (let j = 0; j <= nv; j++) {
      const k = j * (nu + 1)
      a.fromBufferAttribute(N, k).add(b.fromBufferAttribute(N, k + nu)).normalize(); N.setXYZ(k, a.x, a.y, a.z); N.setXYZ(k + nu, a.x, a.y, a.z)
      if (p.fromBufferAttribute(P, k).distanceToSquared(q.fromBufferAttribute(P, k + (nu >> 1))) < 1e-10) { a.set(0, 0, 0); for (let i = 0; i <= nu; i++) a.add(b.fromBufferAttribute(N, k + i)); if (a.lengthSq() > 0) { a.normalize(); for (let i = 0; i <= nu; i++) N.setXYZ(k + i, a.x, a.y, a.z) } }
    }
  }
  return g
}
// 把單層曲面變成有厚度、邊緣收薄的殼
export function shell(g, thick, back = 0.9) {
  const b = g.clone(), P = g.attributes.position, N = g.attributes.normal, T = g.attributes.aThin, bp = b.attributes.position, bn = b.attributes.normal, bc = b.attributes.color
  for (let i = 0; i < P.count; i++) {
    const t = thick * 0.5 * (1 - T.getX(i) ** 3)
    const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), x = P.getX(i), y = P.getY(i), z = P.getZ(i)
    P.setXYZ(i, x + nx * t, y + ny * t, z + nz * t); bp.setXYZ(i, x - nx * t, y - ny * t, z - nz * t); bn.setXYZ(i, -nx, -ny, -nz)
    bc.setXYZ(i, bc.getX(i) * back, bc.getY(i) * back, bc.getZ(i) * back)
  }
  b.userData = { ix: g.userData.ix.map((a) => { const r = a.slice(); for (let i = 0; i < r.length; i += 3) { r[i + 1] = a[i + 2]; r[i + 2] = a[i + 1] } return r }) }; b.setIndex(b.userData.ix[0])
  return merge([g, b])
}
export function merge(list) {
  let base = 0; const ix = [[], [], []]
  for (const x of list) { x.userData.ix.forEach((a, t) => { for (const i of a) ix[t].push(i + base) }); base += x.attributes.position.count }
  const g = mergeGeometries(list, false); if (!g) throw new Error('幾何欄位不一致'); list.forEach((x) => x.dispose()); g.userData = { ix }; return g
}

// 零件：橢球與沿線的管子，顏色寫在頂點上
export function blob(center, r, color, { scale = [1, 1, 1], dir, w = 8, h = 6, bottom } = {}) {
  const g = new THREE.SphereGeometry(r, w, h), c = col(color), c2 = bottom ? col(bottom) : c, n = g.attributes.position.count
  g.rotateX(Math.PI / 2)
  const a = new Float32Array(n * 3), P = g.attributes.position
  for (let i = 0; i < n; i++) { const t = P.getZ(i) / r * 0.5 + 0.5; a[i * 3] = mix(c2.r, c.r, t); a[i * 3 + 1] = mix(c2.g, c.g, t); a[i * 3 + 2] = mix(c2.b, c.b, t) }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aThin', new THREE.BufferAttribute(new Float32Array(n), 1))
  g.userData = { ix: gridIndex(w, h, [3, 2], true) }; g.setIndex(g.userData.ix[0])
  g.scale(...scale)
  if (dir) g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize()))
  g.translate(center.x, center.y, center.z)
  return g
}
export function tube(points, radius, color, { sides = 6, tip } = {}) {
  const n = points.length, c = col(color), c2 = tip ? col(tip) : c, t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0.31, 0.95, 0.05)
  const T = points.map((_, i) => new THREE.Vector3().subVectors(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]).normalize())
  a.crossVectors(up, T[0]).normalize()
  const A = T.map((q) => { a.addScaledVector(q, -a.dot(q)).normalize(); return a.clone() })
  return grid(sides, n - 1, (u, v, o) => {
    const i = Math.round(v * (n - 1)), r = typeof radius === 'function' ? radius(v) : radius
    t.copy(T[i]); a.copy(A[i]); b.crossVectors(t, a)
    const th = u * Math.PI * 2
    o.p.copy(points[i]).addScaledVector(a, Math.cos(th) * r).addScaledVector(b, Math.sin(th) * r)
    o.c.copy(c).lerp(c2, v)
  }, true, [3, 1])
}
export const bez = (p0, p1, p2, p3, n) => Array.from({ length: n + 1 }, (_, i) => new THREE.CubicBezierCurve3(p0, p1, p2, p3).getPoint(i / n))
export const V = (x, y, z) => new THREE.Vector3(x, y, z)

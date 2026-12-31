// 建模工具：所有零件都靠「輪廓線 × 剖面」掃出來，邊緣一律有圓角，法線自己算，亮面才不會有折痕。
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

// 細緻度：1 是 high；mid、low 用同一套建模程式、較少的分段重建
export let D = 1
export const setDetail = (d) => { D = d }
export const cut = (n, min = 3) => Math.max(Math.min(n, min), Math.round(n * D))

// 依頂點法線把三角形翻到正確方向，建模時就不用管繞向
export function orient(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index.array
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    const d = (uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2])
    if (d < 0) { const s = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = s }
  }
  return g
}
export function make(pos, nor, uv, index, occ) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv ?? new Float32Array(pos.length / 3 * 2), 2))
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1))
  if (nor) { g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); orient(g) } else g.computeVertexNormals()
  g.setAttribute('occ', new THREE.Float32BufferAttribute(occ ?? new Float32Array(pos.length / 3).fill(1), 1))
  return g
}
export function gridIndex(cols, rows, wrap) {
  const out = [], n = wrap ? cols : cols - 1
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < n; i++) {
    const a = j * cols + i, b = j * cols + (i + 1) % cols, c = a + cols, d = b + cols
    out.push(a, b, d, a, d, c)
  }
  return out
}

// 折線加圓角。corners: [r, z, 圓角長度?, 遮蔽?]；沿行進方向的右手邊是外側
export function profile(corners, steps = 4) {
  steps = cut(steps, 2)
  const out = [], seg = []
  for (let i = 0; i < corners.length - 1; i++) {
    const dr = corners[i + 1][0] - corners[i][0], dz = corners[i + 1][1] - corners[i][1], l = Math.hypot(dr, dz) || 1
    seg.push({ dr: dr / l, dz: dz / l, nr: dz / l, nz: -dr / l })
  }
  corners.forEach(([r, z, f = 0, o = 1], i) => {
    const A = seg[i - 1], B = seg[i]
    if (!A || !B) { const s = A ?? B; out.push([r, z, s.nr, s.nz, o]); return }
    if (!f) { out.push([r, z, A.nr, A.nz, o], [r, z, B.nr, B.nz, o]); return }
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, a = (1 - t) * (1 - t), b = t * t
      const nr = lerp(A.nr, B.nr, t), nz = lerp(A.nz, B.nz, t), l = Math.hypot(nr, nz) || 1
      out.push([r - A.dr * f * a + B.dr * f * b, z - A.dz * f * a + B.dz * f * b, nr / l, nz / l, o])
    }
  })
  return out
}
// 沿輪廓 loop（點＋外法線）掃剖面；剖面的 r 是往外偏移
export function sweep(loop, corners, { uRep = 1, vScale = 4, steps = 4 } = {}) {
  const prof = profile(corners, steps), pos = [], nor = [], uv = [], occ = []
  let v = 0
  prof.forEach(([r, z, nr, nz, o], j) => {
    if (j) v += Math.hypot(r - prof[j - 1][0], z - prof[j - 1][1])
    for (let i = 0; i <= loop.length; i++) {
      const q = loop[i % loop.length]
      const rr = q.min !== undefined ? Math.max(r, q.min) : r
      pos.push(q.x + q.nx * rr, q.y + q.ny * rr, z); nor.push(q.nx * nr, q.ny * nr, nz)
      uv.push(i / loop.length * uRep, v * vScale); occ.push(o)
    }
  })
  return make(pos, nor, uv, gridIndex(loop.length + 1, prof.length), occ)
}
const circles = {}
export const circle = (n) => circles[n] ??= Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return { x: 0, y: 0, nx: Math.cos(a), ny: Math.sin(a) } })
export const lathe = (corners, n = 96, opts) => sweep(circle(cut(n, 12)), corners, opts)

// 圓角矩形輪廓（XY 平面，逆時針）
export function rrect(w, h, r, nc = 8) {
  nc = cut(nc, 3)
  const out = [], hx = w / 2 - r, hy = h / 2 - r
  for (const [cx, cy, a0] of [[hx, hy, 0], [-hx, hy, 1], [-hx, -hy, 2], [hx, -hy, 3]]) for (let k = 0; k <= nc; k++) {
    const a = (a0 + k / nc) * Math.PI / 2, nx = Math.cos(a), ny = Math.sin(a)
    out.push({ x: cx + nx * r, y: cy + ny * r, nx, ny, min: -r + 0.002 })
  }
  return out
}
export const sdRR = (x, y, w, h, r) => { const qx = Math.abs(x) - w / 2 + r, qy = Math.abs(y) - h / 2 + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r }

// 圓角矩形的高度面 z = f(x, y)。邊界剛好貼著圓角
export function pad(w, h, r, f, nx = 24, ny = 16, occFn) {
  const pos = [], nor = [], uv = [], occ = [], e = 1e-3
  const ease = (t) => lerp(t, 0.5 - Math.cos(t * Math.PI) / 2, 0.8), soft = nx > 60 ? 0.12 : 1
  nx = cut(nx, 4); ny = cut(ny, 4)
  for (let j = 0; j <= ny; j++) {
    const y = (ease(j / ny) - 0.5) * h, q = Math.max(0, Math.abs(y) - h / 2 + r), half = w / 2 - r + Math.sqrt(Math.max(0, r * r - q * q))
    for (let i = 0; i <= nx; i++) {
      const s = i / nx, x = lerp(s, ease(s), soft) * 2 * half - half
      const z = f(x, y)
      let gx = (f(x + e, y) - f(x - e, y)) / (2 * e), gy = (f(x, y + e) - f(x, y - e)) / (2 * e)
      gx = clamp(gx, -8, 8); gy = clamp(gy, -8, 8)
      const l = Math.hypot(gx, gy, 1)
      pos.push(x, y, z); nor.push(-gx / l, -gy / l, 1 / l); uv.push(x / w + 0.5, y / h + 0.5); occ.push(occFn ? occFn(x, y) : 1)
    }
  }
  return make(pos, nor, uv, gridIndex(nx + 1, ny + 1), occ)
}

function flat(pos, uv) {
  const g = make(pos, null, uv, Array.from({ length: pos.length / 3 }, (_, i) => i))
  return g
}
// 菱格滾花：每一格是一個小金字塔，四個平面各自反光
export function diamondKnurl(R, z0, z1, around, depth) {
  around = cut(around, 24)
  const pos = [], uv = [], H = z1 - z0, rows = Math.max(2, Math.round(H / (2 * Math.PI * R / around))), dz = H / rows
  const at = (i, j, r) => { const a = i / around * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, clamp(z0 + j * dz, z0, z1)] }
  for (let j = 0; j <= rows * 2; j++) for (let i = 0; i < around; i++) {
    const c = i + (j % 2) / 2, y = j / 2, top = at(c, clamp(y, 0.12, rows - 0.12), R)
    const k = [at(c + 0.5, y, R - depth), at(c, y + 0.5, R - depth), at(c - 0.5, y, R - depth), at(c, y - 0.5, R - depth)]
    for (let s = 0; s < 4; s++) { if ((j === 0 && s >= 2) || (j === rows * 2 && s < 2)) continue; pos.push(...top, ...k[s], ...k[(s + 1) % 4]); uv.push(c / 8, y, c / 8 + 0.1, y, c / 8, y + 0.1) }
  }
  return flat(pos, uv)
}
// 直條滾花
export function straightKnurl(R, z0, z1, teeth, depth) {
  teeth = cut(teeth, 30)
  const pos = [], uv = [], p = (t, r, z) => { const a = t / teeth * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z] }
  const prof = [[0, 0], [0.3, 1], [0.7, 1], [1, 0]]
  for (let i = 0; i < teeth; i++) for (let k = 0; k < 3; k++) {
    const [a, ra] = prof[k], [b, rb] = prof[k + 1], A = p(i + a, R - depth + ra * depth, z0), B = p(i + b, R - depth + rb * depth, z0), C = [B[0], B[1], z1], D = [A[0], A[1], z1]
    pos.push(...A, ...B, ...C, ...A, ...C, ...D)
    const u = i / 8, w = (i + 0.1) / 8; uv.push(u, 0, w, 0, w, 1, u, 0, w, 1, u, 1)
  }
  return flat(pos, uv)
}

export const move = (g, x, y, z) => g.translate(x, y, z)
export const toTop = (g) => g.rotateX(-Math.PI / 2) // +Z 朝上
export const toBack = (g) => g.rotateY(Math.PI) // +Z 朝背面
// three 內建形狀補上 occ，才能和自製的合併
export function fill(g) { if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); if (!g.attributes.occ) g.setAttribute('occ', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); return g }
export function merge(list) { list.forEach(fill); const g = mergeGeometries(list); list.forEach((x) => x.dispose()); return g }

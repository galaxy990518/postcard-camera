// 機身和頂蓋：同一個圓角外殼，沿接縫切成兩片；接縫高度會沿著機身一圈改變
import { make, gridIndex, cut, D, smooth, lerp, clamp, sdRR, pad, sweep, rrect, move, merge, toBack } from './geo.js'

export const HX = 2, HY = 1.19, HZ = 0.51, RC = 0.42, EDGE = 0.24
export const LENS = { x: 0.2, y: -0.04 }
export const FINDER = { x: 1.13, y: 0.86, w: 0.38, h: 0.29, r: 0.045 }, FLASH = { x: 1.625, y: 0.86, w: 0.44, h: 0.29, r: 0.07 }
export const SLOT = { x: 0.79, w: 1.62, h: 0.17 }
export const GRIP = { x: -1.38, y: -0.085, w: 0.98, h: 1.85, r: 0.2 }
const bulge = (x, y) => 0.042 * Math.max(0, 1 - (x / HX) ** 2) * Math.max(0, 1 - (y / HY) ** 2)
export const faceZ = (x, y) => { const q = Math.max(0, Math.abs(x) - (HX - RC)); return HZ - RC + Math.sqrt(Math.max(0, RC * RC - q * q)) + bulge(x, y) }

// 機身一圈的取樣點：正面和觀景窗附近加密
function columns() {
  const out = [], nc = cut(10), line = (xs, s) => xs.forEach((x) => out.push({ x, z: HZ * s, nx: 0, nz: s }))
  const arc = (cx, cz, a0) => { for (let k = 0; k <= nc; k++) { const a = a0 + k / nc * Math.PI / 2; out.push({ x: cx + Math.cos(a) * RC, z: cz + Math.sin(a) * RC, nx: Math.cos(a), nz: Math.sin(a) }) } }
  const X = HX - RC, front = []
  for (let x = X; x > -X;) { front.push(x); x -= x > 0.82 && x < 1 ? 0.009 : x > 0.82 ? 0.02 : 0.055 / D } // 觀景窗附近要密，挖洞才乾淨，不隨細緻度降
  arc(X, HZ - RC, 0); line(front.slice(1), 1)
  arc(-X, HZ - RC, Math.PI / 2); arc(-X, -HZ + RC, Math.PI)
  line(Array.from({ length: cut(24) }, (_, i) => lerp(-X, X, (i + 1) / (cut(24) + 1))), -1)
  arc(X, -HZ + RC, Math.PI * 1.5)
  return out
}
const LOW = 0.69, HIGH = 0.89
function seamAt(c) {
  const drop = smooth(1.72, 1.97, Math.abs(c.x))
  if (c.nz > 0 && c.x > 0) return lerp(HIGH, LOW, Math.max(drop, smooth(0.86, 0.965, c.x)))
  return lerp(HIGH, LOW, drop)
}
const near = (d, w) => Math.exp(-((Math.max(0, d) / w) ** 2))
function shade(x, y, z, nz) { // 零件根部的接觸陰影
  let o = lerp(0.68, 1, smooth(-1.25, 0.35, y)) // 往下漸暗，正面才不會是一片平的顏色
  if (nz > 0.2) {
    o *= 1 - 0.6 * near(Math.hypot(x - LENS.x, y - LENS.y) - 0.965, 0.09)
    o *= 1 - 0.5 * near(sdRR(x - GRIP.x, y - GRIP.y, GRIP.w, GRIP.h, GRIP.r), 0.045)
  }
  return o
}

export function buildShell() {
  const cols = columns(), n = cols.length
  const seam = cols.map(seamAt), slope = seam.map((s, i) => { const a = cols[(i + n - 1) % n], b = cols[(i + 1) % n]; return Math.min(2.4, Math.hypot(1, (seam[(i + 1) % n] - seam[(i + n - 1) % n]) / (Math.hypot(a.x - b.x, a.z - b.z) || 1))) })
  const LIP = 0.024, DEEP = 0.055, G = D < 1 ? [0, 0.005, 0.016, 0.05] : [0, 0.002, 0.005, 0.01, 0.016, 0.025, 0.05]
  function shell(isCap) {
    const pos = [], uv = [], occ = [], sgn = isCap ? 1 : -1
    // 接縫高的地方離圓角很近，縫邊要收窄，不然面會折疊
    const steep = slope.map((k, i) => (isCap ? Math.min(k, (HY - EDGE - 0.006 - seam[i]) / 0.057) : k))
    let rows = 0
    const row = (fn) => { cols.forEach((c, i) => { const p = fn(c, i); pos.push(p[0], p[1], p[2]); uv.push(p[0], p[1]); occ.push(p[3] ?? 1) }); rows++ }
    const at = (c, y, inset, o = 1) => {
      const x = c.x - c.nx * inset, z = c.z - c.nz * inset
      return [x, y, z + Math.max(0, c.nz) * bulge(x, y), o * shade(x, y, z, c.nz)]
    }
    const skin = isCap ? 0 : 0.01 // 頂蓋比機身多出一點點
    row((c, i) => at(c, seam[i], DEEP, 0.05))
    G.forEach((g) => row((c, i) => { const k = Math.max(0, LIP - g); return at(c, seam[i] + sgn * (0.007 + g) * steep[i], skin + (LIP - Math.sqrt(LIP * LIP - k * k)), lerp(0.3, 1, smooth(0, 0.03, g))) }))
    const g1 = 0.057, yEnd = HY - EDGE, K = isCap ? 11 : cut(20)
    for (let k = 1; k <= K; k++) row((c, i) => { const y0 = seam[i] + sgn * g1 * steep[i], y1 = isCap ? Math.max(yEnd, y0 + 0.004) : -yEnd; return at(c, lerp(y0, y1, k / K), skin) })
    const R = isCap ? 11 : cut(8)
    for (let k = 1; k <= R; k++) { const a = k / R * Math.PI / 2; row((c) => at(c, sgn * (yEnd + EDGE * Math.sin(a)), skin + EDGE * (1 - Math.cos(a)))) }
    if (isCap) {
      // 頂面往出紙口收，再往下折進去
      const hx = SLOT.w / 2 - SLOT.h / 2, r = SLOT.h / 2
      const toSlot = cols.map((c) => { // 頂面每個點對到出紙口邊上的點
        const x = c.x - c.nx * EDGE, z = c.z - c.nz * EDGE, px = SLOT.x + clamp(c.x / (HX - RC), -1, 1) * hx
        return { x: px, z: 0, nx: c.nx, nz: c.nz, ox: x, oz: z }
      })
      const crown = (x, z) => HY + 0.022 * Math.max(0, 1 - (x / 1.76) ** 2) * Math.max(0, 1 - (z / 0.27) ** 2)
      const lip = 0.014
      for (const t of [0.04, 0.16, 0.35, 0.55, 0.75, 0.9, 1]) row((c, i) => { const s = toSlot[i], x = lerp(s.ox, s.x + s.nx * (r + lip), t), z = lerp(s.oz, s.z + s.nz * (r + lip), t); return [x, crown(x, z), z, 1] })
      for (let k = 1; k <= 5; k++) { const a = k / 5 * Math.PI / 2; row((c, i) => { const s = toSlot[i], q = r + lip * (1 - Math.sin(a)); return [s.x + s.nx * q, crown(s.x, 0) - lip * (1 - Math.cos(a)), s.nz * q, lerp(1, 0.45, k / 5)] }) }
      row((c, i) => { const s = toSlot[i]; return [s.x + s.nx * r, crown(s.x, 0) - lip - 0.012, s.nz * r, 0.12] })
    } else for (const k of [0.8, 0.5, 0.2, 0.001]) row((c) => { const p = at(c, -HY, EDGE + skin); return [lerp(p[0] * k, p[0], 0.3 * k), -HY, p[2] * k, 1] })
    const index = gridIndex(n, rows, true)
    const g = make(pos, null, uv, index, occ)
    // computeVertexNormals 需要一致的繞向：欄是逆時針、列往 sgn 方向，頂蓋要反過來
    if (g.attributes.normal.getZ(n * (G.length + 2) + cols.findIndex((c) => c.nz === 1 && c.x < 0.3)) < 0) { const ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const s = ix[t]; ix[t] = ix[t + 1]; ix[t + 1] = s } g.computeVertexNormals() }
    // 正面開洞：鏡頭、觀景窗、閃光燈
    const hit = (x, y, z) => z > 0.3 && (Math.hypot(x - LENS.x, y - LENS.y) < 0.87 || [FINDER, FLASH].some((q) => sdRR(x - q.x, y - q.y, q.w - 0.03, q.h - 0.03, 0.03) < 0))
    const p = g.attributes.position, keep = [], ix = g.index.array
    for (let t = 0; t < ix.length; t += 3) if (![0, 1, 2].every((k) => hit(p.getX(ix[t + k]), p.getY(ix[t + k]), p.getZ(ix[t + k])))) keep.push(ix[t], ix[t + 1], ix[t + 2])
    g.setIndex(keep)
    return g
  }
  return { cap: shell(true), body: shell(false) }
}

// 握把：微微鼓起的底板，上面一條一條的圓條
export function buildGrip() {
  const { w, h, r } = GRIP, n = 21, W = w - 0.16, H = h - 0.17, pitch = W / n
  const top = (x, y) => {
    const base = faceZ(x + GRIP.x, y + GRIP.y) - 0.012, d = -sdRR(x, y, w, h, r), e = clamp(d / 0.085)
    return base + 0.115 * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)) + 0.045 * (1 - (x / (w / 2)) ** 2) * clamp(d / 0.1)
  }
  const panel = (x, y) => -sdRR(x, y, W + 0.03, H + 0.03, 0.14), sink = (x, y) => top(x, y) - 0.014 * smooth(0, 0.035, panel(x, y))
  const list = [pad(w, h, r, sink, 32, 28, (x, y) => lerp(1, 0.4, smooth(0, 0.03, panel(x, y))))]
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * pitch - W / 2, q = Math.max(0, Math.abs(cx) - W / 2 + 0.13), len = H - 2 * (0.13 - Math.sqrt(0.13 ** 2 - q * q)), bw = pitch * 0.94, br = bw / 2
    const f = (x, y) => { const s = Math.max(0, Math.abs(y) - len / 2 + 0.07), k = Math.sqrt(Math.max(0, 1 - (x / br) ** 2 - (s / 0.07) ** 2)); return top(cx + x, y) - 0.016 + 0.04 * k }
    list.push(move(pad(bw, len, br * 0.98, f, 6, 14, (x) => lerp(1, 0.45, (Math.abs(x) / br) ** 3)), cx, 0, 0))
  }
  return move(merge(list), GRIP.x, GRIP.y, 0)
}
// 背面螢幕外框
export const SCREEN = { x: 0.3, y: -0.07, w: 2.76, h: 1.79, r: 0.15 }
export function buildBezel() {
  const g = sweep(rrect(SCREEN.w, SCREEN.h, SCREEN.r, 10), [[0.085, 0.44, 0, 0.5], [0.085, 0.575, 0.03], [0.012, 0.575, 0.012], [0.004, 0.5, 0, 0.2]])
  return move(toBack(g), SCREEN.x, SCREEN.y, 0)
}

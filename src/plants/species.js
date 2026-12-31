// 每一種花、果、葉。統一約定：原點是接在莖上的點，+Z 朝外（花臉朝 +Z），+Y 是葉面朝上。
import * as THREE from 'three'
import { rng, clamp, mix, smooth, noise, col, grid, shell, merge, blob, tube, bez, V } from './util.js'

// 花瓣曲面。a0→a1 是花瓣從花心到末端的張開角（0＝沿花軸、90°＝攤平、更大＝往後翻）
export function petal(o, seed) {
  const { L, width, tip = 0.2, tipPow = 2.5, notch = 0, a0, a1, bend = 1, cup = 0.6, ruffle = 0, freq = 9, ragged = 0.02, crinkle = 0, groove = 0, pleat = 0, pleats = 5, roll = 0, twist = 0, n = 20, thick = 0.02, r0 = 0.03, ao = 0.45, tint = [1, 1, 1], back = 0.9, solid = false } = o
  const N = 48, sr = [r0 * L], sz = [0], sa = []
  for (let i = 0; i <= N; i++) sa.push(mix(a0, a1, Math.pow(i / N, bend)))
  for (let i = 1; i <= N; i++) { const a = (sa[i] + sa[i - 1]) / 2; sr.push(sr[i - 1] + Math.sin(a) * L / N); sz.push(sz[i - 1] + Math.cos(a) * L / N) }
  const at = (arr, l) => { const x = clamp(l) * N, i = Math.min(N - 1, Math.floor(x)); return mix(arr[i], arr[i + 1], x - i) }
  const g = grid(n, n, (U, v, q) => {
    const u = U * 2 - 1, au = Math.abs(u)
    const l = v * (1 - tip * Math.pow(au, tipPow) - notch * Math.exp(-u * u * 26) + ragged * noise(u * 6 + 9, seed, 3) * v) / (1 + ragged)
    const a = at(sa, l), sa_ = Math.sin(a), ca = Math.cos(a)
    const w = width(v) * L, c = (typeof cup === 'function' ? cup(v) : cup) + 1e-3, ph = u * c
    let lat = w * Math.sin(ph) / c, off = w * (1 - Math.cos(ph)) / c
    const e = Math.max(au * au * smooth(0.15, 0.9, v), smooth(0.6, 1, v)), per = u * (1 + (1 - v) * 1.2)
    off += ruffle * L * e * (0.55 * Math.sin(per * freq * 0.5 + seed * 1.7) + 0.9 * noise(per * freq * 0.36, seed * 3.1, 5) + 0.35 * Math.sin(per * freq * 1.3 + seed))
    lat += ruffle * L * 0.35 * e * noise(per * freq * 0.5, seed * 5.3, 7)
    if (crinkle) off += crinkle * L * smooth(0.1, 0.5, v) * (noise(u * 7, v * 4 + seed * 9, 11) + 0.6 * noise(u * 15, v * 7 + seed * 9, 13))
    if (pleat) off += pleat * L * smooth(0.12, 0.6, v) * (Math.cos(u * Math.PI * pleats + seed) + 0.5 * Math.cos(u * Math.PI * pleats * 1.9 + seed * 2.3))
    off -= groove * L * Math.exp(-u * u * 30) * Math.sin(Math.PI * Math.min(1, v * 1.1))
    const ro = roll + twist * v, cr = Math.cos(ro), srr = Math.sin(ro), la = lat * cr - off * srr, of = lat * srr + off * cr
    q.p.set(at(sr, l) - ca * of, -la, at(sz, l) + sa_ * of)
    q.thin = Math.max(Math.pow(au, 3) * smooth(0, 0.3, v), smooth(0.72, 1, v))
    const k = mix(ao, 1, smooth(0, 0.42, v)); q.c.setRGB(k * tint[0], k * tint[1], k * tint[2])
  })
  return solid ? shell(g, thick * L, back) : g
}
export function whorl(count, make, { phase = 0, tilt = 0, z = 0, R, jitter = 0.06 } = {}) {
  return Array.from({ length: count }, (_, i) => {
    const g = make(i); g.rotateY(tilt * (R ? R.range(0.4, 1) * R.sign() : 1)); g.rotateZ(phase + (i / count) * Math.PI * 2 + (R ? R.range(-jitter, jitter) : 0)); g.translate(0, 0, z); return g
  })
}
const sepals = (n, L, w, a0, a1, color, seed, z = 0, res = 8) => whorl(n, (i) => paint(petal({ L, width: (v) => w * Math.pow(Math.sin(Math.PI * clamp(0.18 + v * 0.8)), 0.8), tip: 0, a0, a1, cup: 1.2, n: res, thick: 0.05, ao: 0.8 }, seed + i), color), { z })
const paint = (g, color, tip) => { const c = col(color), c2 = col(tip ?? color), a = g.attributes.color, u = g.attributes.uv; for (let i = 0; i < a.count; i++) { const t = u.getY(i); a.setXYZ(i, a.getX(i) * mix(c.r, c2.r, t), a.getY(i) * mix(c.g, c2.g, t), a.getZ(i) * mix(c.b, c2.b, t)) } return g }
const vary = (R, k = 0.08) => { const b = R.range(1 - k, 1 + k * 0.4); return [b, b * R.range(1 - k, 1 + k), b * R.range(1 - k, 1 + k)] }

export function hibiscus({ L = 0.8, open = 1, seed = 1, n = 36, column = '#ff5a6e', columnTip = '#ffd9a0', anther = '#ffc21a', stigma = '#e01020', green = '#4c8f1e', low = false }) {
  const R = rng(seed)
  const petals = whorl(5, (i) => petal({
    L: L * R.range(0.94, 1.08), width: (v) => 0.08 + 0.43 * Math.pow(Math.sin(Math.min(1, v * 1.1) * Math.PI * 0.5), 1.5) - 0.1 * smooth(0.78, 1, v),
    tip: R.range(0.24, 0.34), tipPow: 2.1, a0: mix(0.12, 0.34, open), a1: mix(0.75, R.range(1.75, 2.45), open), bend: 0.95, cup: ((e) => (v) => mix(1.7, e, smooth(0, 0.75, v)))(R.range(-0.5, 0.6)), ruffle: 0.105, freq: R.range(8, 11), ragged: n > 30 ? 0.05 : 0.025, crinkle: 0.008, pleat: 0.014, pleats: R.range(4.5, 6), roll: 0.3, twist: R.range(-0.25, 0.35), n, thick: 0.014, ao: 0.45, tint: vary(R, 0.1), back: 0.9,
  }, seed * 10 + i), { R, tilt: 0.18, z: L * 0.06, jitter: 0.09 })
  const parts = low ? [blob(V(0, 0, L * 0.05), L * 0.12, green, { scale: [1, 1, 1.3] })] : [blob(V(0, 0, L * 0.05), L * 0.1, green, { scale: [1, 1, 1.2], w: 12, h: 8 }), ...sepals(5, L * 0.36, 0.26, 0.5, 0.85, green, seed), ...sepals(7, L * 0.22, 0.09, 1.0, 1.9, green, seed + 9)]
  const CL = L * mix(0.8, 1.05, R()), side = R() * 7, sx = Math.cos(side) * CL * 0.16, sy = Math.sin(side) * CL * 0.16
  const pts = bez(V(0, 0, L * 0.08), V(0, 0, CL * 0.4), V(sx * 0.3, sy * 0.3, CL * 0.75), V(sx, sy, CL), 16)
  parts.push(tube(pts, (v) => L * mix(0.034, 0.017, v), column, { sides: low ? 4 : 9, tip: columnTip }))
  const big = n > 26, cnt = low ? 12 : big ? 64 : 30
  for (let i = 0; i < cnt; i++) {
    const t = mix(0.5, 0.95, i / cnt), p = pts[Math.floor(t * 16)].clone().lerp(pts[Math.min(16, Math.floor(t * 16) + 1)], (t * 16) % 1), th = i * 2.4 + R.range(-0.3, 0.3), l = L * R.range(0.05, 0.095)
    const d = V(Math.cos(th), Math.sin(th), R.range(0.1, 0.6)).normalize(), e = p.clone().addScaledVector(d, l)
    if (!low) parts.push(tube([p, e], L * 0.0045, columnTip, { sides: 3 }))
    parts.push(blob(low ? p.addScaledVector(d, L * 0.03) : e, L * R.range(0.014, 0.02) * (low ? 2 : 1), anther, { w: big ? 9 : low ? 4 : 5, h: big ? 6 : low ? 3 : 4, bottom: '#f08a00' }))
  }
  if (!low) for (let i = 0; i < 5; i++) { const th = i / 5 * Math.PI * 2, e = pts[16].clone().add(V(Math.cos(th) * L * 0.055, Math.sin(th) * L * 0.055, L * 0.05)); parts.push(tube([pts[16], pts[16].clone().lerp(e, 0.6).add(V(0, 0, L * 0.012)), e], L * 0.006, columnTip, { sides: 4 }), blob(e, L * 0.021, stigma, { w: 8, h: 6 })) }
  return { petals: merge(petals), parts: merge(parts), reach: L * 0.8 }
}

export function poppy({ L = 0.8, open = 1, seed = 1, n = 36, low = false }) {
  const R = rng(seed), P = (i, k, a) => petal({
    L: L * k * R.range(0.94, 1.06), width: (v) => 0.1 + 0.58 * Math.pow(Math.sin(Math.min(1, v * 1.12) * Math.PI * 0.5), 1.15) - 0.12 * smooth(0.72, 1, v), tip: 0.36, tipPow: 2.1,
    a0: 1.15, a1: mix(0.35, a, open), bend: 0.9, cup: ((e) => (v) => mix(0.3, e, v))(R.range(0.7, 1.2)), ruffle: 0.1, freq: R.range(6.5, 9), ragged: 0.045, crinkle: 0.008, pleat: 0.009, pleats: R.range(4, 6), roll: 0.12, twist: R.range(-0.15, 0.15), n, thick: 0.01, ao: 0.5, tint: vary(R, 0.12), back: 0.85,
  }, seed * 10 + i)
  const petals = [...whorl(3, (i) => P(i, 1.08, R.range(1.2, 1.7)), { R, tilt: 0.08, z: L * 0.01, jitter: 0.12 }), ...whorl(3, (i) => P(i + 3, 0.9, R.range(0.55, 0.95)), { R, tilt: 0.1, phase: Math.PI / 3, z: L * 0.05, jitter: 0.12 })]
  const parts = [blob(V(0, 0, 0), L * 0.07, '#4f7d25'), blob(V(0, 0, L * 0.17), L * 0.1, '#b9cf4a', { scale: [1, 1, 1.25], w: low ? 7 : 14, h: low ? 5 : 10, bottom: '#5f8f22' })]
  if (!low) for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; parts.push(tube(bez(V(Math.cos(t) * L * 0.095, Math.sin(t) * L * 0.095, L * 0.2), V(Math.cos(t) * L * 0.075, Math.sin(t) * L * 0.075, L * 0.28), V(Math.cos(t) * L * 0.03, Math.sin(t) * L * 0.03, L * 0.31), V(0, 0, L * 0.31), 5), L * 0.012, '#e9e37a', { sides: 4 })) }
  const big = n > 26, cnt = low ? 16 : big ? 110 : 44
  for (let i = 0; i < cnt; i++) {
    const th = i * 2.399963, k = R(), r = L * mix(0.16, 0.36, k), z = L * mix(0.27, 0.16, k) * R.range(0.85, 1.15), e = V(Math.cos(th) * r, Math.sin(th) * r, z), b = V(Math.cos(th) * L * 0.07, Math.sin(th) * L * 0.07, L * 0.06)
    parts.push(tube(bez(b, b.clone().lerp(e, 0.4).add(V(0, 0, L * 0.05)), b.clone().lerp(e, 0.75).add(V(0, 0, L * 0.05)), e, big ? 4 : 2), L * 0.0055, '#ffd24a', { sides: 3, tip: '#ff9a10' }), blob(e, L * R.range(0.018, 0.026) * (low ? 1.7 : 1), '#ffab12', { scale: [1.35, 0.8, 0.8], w: big ? 6 : 5, h: 4, bottom: '#e06a00' }))
  }
  return { petals: merge(petals), parts: merge(parts), reach: L * 0.8 }
}

export function clematis({ L = 0.4, seed = 1, n = 22, low = false }) {
  const R = rng(seed)
  const petals = whorl(6, (i) => petal({ L: L * R.range(0.9, 1.08), width: (v) => 0.03 + 0.235 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v), 0.85)), 0.85) * (1 - 0.1 * v), tip: 0, a0: 1.05, a1: R.range(1.5, 2.1), cup: (v) => mix(0.9, 0.3, v), ruffle: 0.03, freq: 11, groove: -0.02, roll: R.range(-0.12, 0.12), twist: R.range(-0.4, 0.4), n, thick: 0.022, ao: 0.55, tint: vary(R, 0.12) }, seed * 10 + i), { R, tilt: 0.12, z: L * 0.02, jitter: 0.1 })
  const parts = [blob(V(0, 0, 0), L * 0.07, '#5a7d20'), blob(V(0, 0, L * 0.08), L * 0.06, '#d9d86a', { w: 10, h: 8 })]
  const cnt = low ? 14 : 40
  for (let i = 0; i < cnt; i++) { const th = i * 2.4, k = i / cnt, e = V(Math.cos(th) * L * mix(0.06, 0.27, k), Math.sin(th) * L * mix(0.06, 0.27, k), L * mix(0.3, 0.17, k) * R.range(0.9, 1.1)), b = V(Math.cos(th) * L * 0.04, Math.sin(th) * L * 0.04, L * 0.06); parts.push(tube([b, b.clone().lerp(e, 0.55).add(V(0, 0, L * 0.05)), e], (v) => L * mix(0.009, 0.014, v), '#efe9a0', { sides: 4, tip: '#ffe25a' }), blob(e, L * 0.02, '#fff0a0', { w: 5, h: 4, bottom: '#c9a020' })) }
  return { petals: merge(petals), parts: merge(parts), reach: L * 0.75 }
}

export function iris({ L = 0.5, seed = 1, n = 26 }) {
  const R = rng(seed)
  const wF = (v) => 0.09 + 0.36 * Math.pow(Math.sin(Math.min(1, v * 1.05) * Math.PI * 0.55), 1.8), wS = (v) => 0.07 + 0.42 * Math.pow(Math.sin(Math.min(1, v * 1.1) * Math.PI * 0.55), 1.4)
  const falls = whorl(3, (i) => petal({ L: L * 1.12 * R.range(0.95, 1.05), width: wF, tip: 0.25, a0: 0.75, a1: R.range(2.75, 3.05), bend: 0.75, cup: (v) => mix(0.8, -0.5, v), ruffle: 0.07, freq: 14, crinkle: 0.008, n, thick: 0.014, ao: 0.6, tint: vary(R, 0.1) }, seed * 10 + i), { R, z: L * 0.1 })
  const stand = whorl(3, (i) => petal({ L: L * 1.08 * R.range(0.95, 1.05), width: wS, tip: 0.28, a0: 0.75, a1: R.range(-0.75, -0.4), bend: 0.9, cup: (v) => mix(0.5, 1.3, v), ruffle: 0.075, freq: 13, crinkle: 0.01, n, thick: 0.012, ao: 0.6, tint: [1.25, 1.2, 1.15] }, seed * 20 + i), { R, phase: Math.PI / 3, z: L * 0.12 })
  const parts = [blob(V(0, 0, L * 0.05), L * 0.085, '#4c7d25', { scale: [1, 1, 1.9], w: 10, h: 8 })]
  for (let k = 0; k < 3; k++) { // 黃色鬍鬚
    const th = k / 3 * Math.PI * 2
    for (let i = 0; i < 46; i++) { const t = i / 46, r = L * mix(0.1, 0.52, t), z = L * (0.13 + 0.33 * Math.sin(t * 2.1)), s = R.range(-0.045, 0.045) * L, p = V(Math.cos(th) * r - Math.sin(th) * s, Math.sin(th) * r + Math.cos(th) * s, z), e = p.clone().add(V(R.range(-0.02, 0.02) * L, R.range(-0.02, 0.02) * L, L * R.range(0.04, 0.07))); parts.push(tube([p, e], L * 0.008, '#ff9d00', { sides: 3, tip: '#ffe640' })) }
  }
  return { petals: merge([...falls, ...stand]), parts: merge(parts), reach: L }
}

export function plumeria({ L = 0.34, seed = 1, n = 20 }) {
  const R = rng(seed)
  const petals = whorl(5, (i) => petal({ L: L * R.range(0.95, 1.05), width: (v) => 0.08 + 0.33 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v), 0.8) * 0.86), 0.9), tip: 0.1, a0: 0.45, a1: R.range(1.6, 2.0), bend: 0.7, cup: (v) => mix(1.2, 0.55, v), ruffle: 0.012, freq: 5, ragged: 0, roll: 0.42, twist: -0.1, n, thick: 0.045, ao: 0.75, tint: vary(R, 0.03), back: 0.97 }, seed * 10 + i), { R, z: L * 0.16, jitter: 0.04 })
  const parts = [tube([V(0, 0, 0), V(0, 0, L * 0.1), V(0, 0, L * 0.24)], (v) => L * mix(0.035, 0.07, v), '#7fae3a', { sides: 9, tip: '#f7efc0' })]
  return { petals: merge(petals), parts: merge(parts), reach: L * 0.8 }
}

export function blossom({ L = 0.3, open = 1, seed = 1, n = 16, low = false }) { // 橙花
  const R = rng(seed)
  const petals = whorl(5, (i) => petal({ L: L * R.range(0.92, 1.08), width: (v) => 0.1 + 0.16 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v), 0.8) * 0.95), 0.8), tip: 0.16, a0: mix(0.2, 0.75, open), a1: mix(0.6, R.range(1.75, 2.35), open), bend: 0.8, cup: 0.9, ruffle: 0.012, freq: 5, ragged: 0, groove: 0.012, roll: R.range(-0.15, 0.15), twist: R.range(-0.25, 0.25), n, thick: 0.06, ao: 0.78, tint: vary(R, 0.02), back: 0.97 }, seed * 10 + i), { R, tilt: 0.1, z: L * 0.05, jitter: 0.09 })
  const parts = [blob(V(0, 0, L * 0.02), L * 0.1, '#7fb03a', { w: 10, h: 7 }), ...(low ? [] : sepals(5, L * 0.18, 0.4, 0.9, 1.0, '#7fb03a', seed)), tube([V(0, 0, L * 0.05), V(0, 0, L * 0.42)], L * 0.022, '#d6e06a', { sides: 6 }), blob(V(0, 0, L * 0.44), L * 0.05, '#e8d83a', { w: 8, h: 6 })]
  const cnt = low ? 9 : 20
  for (let i = 0; i < cnt; i++) { const th = i / cnt * Math.PI * 2 + R.range(-0.1, 0.1), r = L * R.range(0.12, 0.24), e = V(Math.cos(th) * r, Math.sin(th) * r, L * R.range(0.34, 0.48)); parts.push(tube([V(Math.cos(th) * L * 0.07, Math.sin(th) * L * 0.07, L * 0.06), V(Math.cos(th) * L * 0.1, Math.sin(th) * L * 0.1, L * 0.24), e], L * 0.012, '#fffdf0', { sides: low ? 3 : 4 }), blob(e, L * (low ? 0.042 : 0.03), '#ffc814', { scale: [0.8, 0.8, 1.7], dir: V(Math.cos(th), Math.sin(th), 1.4), w: low ? 4 : 6, h: low ? 3 : 5, bottom: '#f09a00' })) }
  return { petals: merge(petals), parts: merge(parts), reach: L * 0.8 }
}

export function pinky({ L = 0.14, seed = 1, n = 12 }) { // 桃紅小花
  const R = rng(seed)
  const petals = whorl(5, (i) => petal({ L: L * R.range(0.92, 1.06), width: (v) => 0.09 + 0.4 * Math.pow(Math.sin(Math.min(1, v * 1.1) * Math.PI * 0.55), 1.5), tip: 0.3, tipPow: 2, notch: 0.1, a0: 0.8, a1: R.range(1.5, 1.95), cup: 0.5, ruffle: 0.03, freq: 7, n, thick: 0.025, ao: 0.65, tint: vary(R) }, seed * 10 + i), { R, z: L * 0.05, jitter: 0.08 })
  const parts = [blob(V(0, 0, 0), L * 0.1, '#5b8f25'), blob(V(0, 0, L * 0.12), L * 0.1, '#ffd21a', { w: 8, h: 6 })]
  for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283; parts.push(blob(V(Math.cos(t) * L * 0.13, Math.sin(t) * L * 0.13, L * 0.15), L * 0.035, '#ffe040', { w: 5, h: 4 })) }
  return { petals: merge(petals), parts: merge(parts), reach: L }
}

// 花苞：花瓣互相包住的螺旋，加花萼
export function bud({ L = 0.2, color = '#fff6e6', tip = '#ffffff', green = '#6fa032', fat = 0.32, seed = 1, stalk = 0.6, low = false }) {
  const c = col(color), c2 = col(tip), S = L * stalk
  const body = grid(low ? 15 : 30, low ? 9 : 18, (u, v, o) => {
    const th = u * Math.PI * 2, sp = (th * 5 / (Math.PI * 2) + v * 1.1 + seed) % 1, r = L * fat * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72) * 0.98 + 0.03), 0.8) * (1 + 0.16 * sp * smooth(0.05, 0.4, v))
    o.p.set(Math.cos(th) * r, Math.sin(th) * r, S + v * L); o.c.copy(c).lerp(c2, v).multiplyScalar(mix(0.72, 1.05, Math.pow(sp, 0.5)))
  }, true)
  const bend = V(L * 0.12, 0, S * 0.5)
  return { parts: merge([tube(bez(V(0, 0, 0), bend, bend, V(0, 0, S + L * 0.05), 6), L * 0.05, green, { sides: 6 }), body, blob(V(0, 0, S), L * fat * 0.62, green, { w: 10, h: 7 }), ...sepals(5, L * 0.52, 0.2, 0.75, 0.05, green, seed, S, low ? 4 : 8)]), reach: L }
}

export function orange({ r = 0.24, seed = 1, stalk = 0.4, low = false }) {
  const R = rng(seed), sq = R.range(0.9, 0.97), k = [R.range(0.94, 1.03), R.range(0.86, 1.02), 1], S = r * stalk
  const skin = grid(low ? 20 : 40, low ? 12 : 24, (u, v, o) => {
    const th = u * Math.PI * 2, ph = v * Math.PI, dip = 0.13 * Math.exp(-ph * ph * 9) + 0.05 * Math.exp(-((Math.PI - ph) ** 2) * 14), rr = r * (1 - dip) * (1 + 0.018 * noise(Math.cos(th) * 1.5 + seed, Math.sin(th) * 1.5 + ph, seed) + 0.012 * Math.cos(th * 9) * Math.exp(-ph * 3))
    o.p.set(Math.sin(ph) * Math.cos(th) * rr, Math.sin(ph) * Math.sin(th) * rr, S + r * sq - Math.cos(ph) * rr * sq); o.u = u * 2; o.v = v
    const a = mix(0.62, 1, smooth(0, 0.35, ph)); o.c.setRGB(k[0] * a, k[1] * a, k[2] * a)
  }, true)
  const parts = [tube(bez(V(0, 0, -0.01), V(r * 0.05, 0, S * 0.3), V(0, 0, S * 0.8), V(0, 0, S + r * 0.17), 6), r * 0.055, '#5d8a2a', { sides: 7 }), ...sepals(5, r * 0.26, 0.42, 1.5, 1.75, '#4c7d22', seed, S + r * 0.1, low ? 4 : 8)]
  return { rind: skin, parts: merge(parts), reach: r * 1.1 }
}

// 剖半的柑橘：果蒂在原點，切面朝 +Z
export function halfCitrus({ r = 0.42, seed = 1, depth = 0.86 }) {
  const h = r * depth
  const skin = grid(56, 20, (u, v, o) => {
    const th = u * Math.PI * 2, t = v * 1.06, ph = Math.min(1, t) * Math.PI / 2, over = Math.max(0, t - 1) / 0.06
    const rr = r * (1 + 0.01 * noise(Math.cos(th) * 2, Math.sin(th) * 2 + v * 3, seed)), rad = Math.sin(ph) * rr * (1 - over * over * 0.03)
    o.p.set(Math.cos(th) * rad, Math.sin(th) * rad, h - Math.cos(ph) * h + over * r * 0.03); o.u = u * 2; o.v = v * 0.5
    const a = mix(0.7, 1, smooth(0, 0.3, v)); o.c.setRGB(a, a, a)
  }, true)
  return { rind: skin, flesh: face(r * 0.975, h + r * 0.03, seed), parts: tube([V(0, 0, -0.02), V(0, 0, r * 0.06)], r * 0.06, '#5d8a2a', { sides: 7 }), reach: r }
}
const face = (r, z, seed) => grid(56, 9, (u, v, o) => { // 切面：果皮略高、果肉微凹又鼓
  const th = -u * Math.PI * 2, d = v * r
  o.p.set(Math.cos(th) * d, Math.sin(th) * d, z - r * 0.02 * smooth(1, 0.9, v) + r * 0.012 * noise(Math.cos(th) * v * 6 + seed, Math.sin(th) * v * 6, 3)); o.u = 0.5 + Math.cos(th) * v * 0.5; o.v = 0.5 + Math.sin(th) * v * 0.5; o.thin = 1
}, true)
// 圓片：邊緣接在原點，片面朝 +Y
export function slice({ r = 0.36, thick = 0.07, seed = 1 }) {
  const a = face(r * 0.985, thick / 2, seed), b = face(r * 0.985, thick / 2, seed + 5); b.rotateY(Math.PI)
  const rim = grid(56, 4, (u, v, o) => { const th = u * Math.PI * 2, k = v * 2 - 1, rr = r * (1 - 0.03 * k * k); o.p.set(Math.cos(th) * rr, Math.sin(th) * rr, k * thick / 2); o.u = u * 2; o.v = 0.4 + v * 0.06 }, true)
  for (const g of [a, b, rim]) { g.rotateX(-Math.PI / 2); g.translate(0, 0, r * 1.06) }
  return { flesh: merge([a, b]), rind: rim, parts: tube([V(0, 0, -0.02), V(0, 0, r * 0.1)], r * 0.05, '#5d8a2a', { sides: 6 }), reach: r }
}

// 葉子。長度 1（含葉柄），實際大小由實例縮放
export function leaf({ w = 0.21, curl = 0.9, fold = 0.5, wave = 0.02, seed = 1, stalk = 0.12, serr = 0, peak = 0.85, low = false }) {
  const N = low ? 12 : 24, z = [stalk], y = [0], L = 1 - stalk
  const ang = (t) => 0.35 - curl * Math.pow(t, 1.3)
  for (let i = 1; i <= N; i++) { const a = ang((i - 0.5) / N); z.push(z[i - 1] + Math.cos(a) * L / N); y.push(y[i - 1] + Math.sin(a) * L / N) }
  const blade = grid(low ? 6 : 10, N, (U, v, o) => {
    const u = U * 2 - 1, i = Math.round(v * N), a = ang(v), hw = w * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v * 0.985 + 0.01), peak)), 0.95) * (1 + serr * Math.sin(v * 60) * Math.abs(u)), f = fold * (1 - 0.4 * v)
    const lift = Math.abs(u) * hw * Math.sin(f) - u * u * hw * 0.28 + wave * Math.abs(u) * Math.sin(v * 13 + seed + (u > 0 ? 1.4 : 0))
    o.p.set(-u * hw * Math.cos(f * 0.8), y[i] + lift * Math.cos(a), z[i] - lift * Math.sin(a)); o.thin = Math.pow(Math.abs(u), 2); const k = mix(0.7, 1, smooth(0, 0.25, v)); o.c.setRGB(k, k, k)
  })
  const st = tube(bez(V(0, 0, 0), V(0, 0.0, stalk * 0.4), V(0, 0, stalk * 0.7), V(0, 0.004, stalk + 0.03), low ? 2 : 4), 0.012, '#c8e090', { sides: low ? 3 : 5 })
  const uv = st.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.1)
  return merge([blade, st])
}
export function monstera({ seed = 1, curl = 0.7, stalk = 0.16 }) {
  const n = 16, L = 1 - stalk
  const blade = grid(n, n, (U, v, o) => {
    const u = U * 2 - 1, a = 0.15 - curl * (v - 0.14), z = (v - 0.14) * L, hw = L * 0.52
    const d = Math.abs(u) * hw, y = -curl * 0.55 * z * z + d * 0.35 - d * d * 1.5 + 0.02 * Math.sin(v * 9 + seed + u * 3) * Math.abs(u) + 0.05 * z
    o.p.set(-u * hw * 0.95, y, stalk + z * Math.cos(a * 0.5)); o.thin = Math.abs(u) ** 2
  })
  const st = tube(bez(V(0, 0, 0), V(0, 0.01, stalk * 0.3), V(0, -0.005, stalk * 0.7), V(0, -0.006, stalk + 0.05), 6), (v) => mix(0.02, 0.012, v), '#c8e090', { sides: 6 })
  const uv = st.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.3)
  return merge([blade, st])
}
export const stalk = (len, r) => tube(bez(V(0, 0, -0.01), V(len * 0.15, 0, len * 0.35), V(len * 0.1, 0, len * 0.75), V(0, 0, len + 0.01), 6), r, '#4c7d25', { sides: 6, tip: '#7fae3a' })

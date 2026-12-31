// Y2K 主題專屬：珠串手腕繩、果凍蝴蝶吊飾、大愛心、愛心快門、星芒閃光。
// 進到這個主題才建，離開就整組釋放，其他三套不多畫、不佔記憶體。
import * as THREE from 'three'
import { make, gridIndex, move, merge, fill, cut, clamp, smooth } from './geo.js'
import { faceZ, HY } from './body.js'
import { SHUTTER, DIAL, WHEEL, DOT } from './details.js'
import { jelly, pearl, chrome } from './materials.js'

// 充氣造型：任意星形輪廓，從中心鼓起來。前後兩面都鼓
function puff(outline, h, back = 0.45, rings = cut(9, 4)) {
  const n = outline.length, pos = [], uv = [], index = []
  for (const [sign, hh] of [[1, h], [-1, h * back]]) {
    const base = pos.length / 3
    for (let j = 0; j <= rings; j++) {
      const s = Math.sin((1 - j / rings) * Math.PI / 2), z = sign * hh * Math.sqrt(Math.max(0, 1 - s * s)) // 邊緣分得密，輪廓才圓
      for (let i = 0; i <= n; i++) { const [x, y] = outline[i % n]; pos.push(x * s, y * s, z); uv.push(i / n, s) }
    }
    const ix = gridIndex(n + 1, rings + 1)
    for (let t = 0; t < ix.length; t += 3) index.push(base + ix[t], base + ix[t + (sign > 0 ? 1 : 2)], base + ix[t + (sign > 0 ? 2 : 1)])
  }
  const g = make(pos, null, uv, index)
  // 正面法線要朝外
  if (g.attributes.normal.getZ(2 * (n + 1)) < 0) { const a = g.index.array; for (let t = 0; t < a.length; t += 3) { const q = a[t + 1]; a[t + 1] = a[t + 2]; a[t + 2] = q } g.computeVertexNormals() }
  return g
}
const loop = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2))
const heart = (R) => loop(cut(64, 28), (t) => [R * Math.sin(t) ** 3, R * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 16])
// 尖端磨圓的星星。k：凹進去多少
const star = (R, points = 5, k = 0.5) => loop(cut(16, 8) * points, (t) => { const u = Math.abs(((t * points / (Math.PI * 2)) % 1) - 0.5) * 2, r = R * (k + (1 - k) * Math.pow(u, 1.5)); return [-Math.sin(t) * r, Math.cos(t) * r] })
const sphere = (r, x = 0, y = 0, z = 0) => fill(new THREE.SphereGeometry(r, cut(24, 10), cut(16, 8))).translate(x, y, z)

// 閃光：粉白的八角星芒
function starFlare() {
  const S = 256, d = new Uint8Array(S * S * 4)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * 2 - 1, v = y / S * 2 - 1, r = Math.hypot(u, v), f = 1 - smooth(0.6, 1, r), i = (y * S + x) * 4, a = (u + v) * 0.707, b = (u - v) * 0.707
    const ray = (p, q, w, l) => Math.exp(-Math.abs(p) * w - Math.abs(q) * l)
    const core = Math.exp(-r * r * 22) + 0.3 * Math.exp(-r * 3.6), rays = 0.9 * (ray(u, v, 45, 2.2) + ray(v, u, 45, 2.2)) + 0.45 * (ray(a, b, 60, 4) + ray(b, a, 60, 4))
    d[i] = 255 * clamp((core + rays) * f); d[i + 1] = 255 * clamp((core + rays * 0.62) * f); d[i + 2] = 255 * clamp((core + rays * 0.95) * f); d[i + 3] = 255
  }
  const t = new THREE.DataTexture(d, S, S); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true
  return t
}

export function createY2k({ env, inner, strap, button, dial, wheel, dot }) {
  const pink = '#ff1a8e', aqua = '#00b4ff', lilac = '#8a3cff'
  const M = {
    pink: jelly(pink), aqua: jelly(aqua), lilac: jelly(lilac), chrome: chrome(),
    // 掛在繩上的要跟著繩子彎
    bPink: jelly(pink, true), bAqua: jelly(aqua, true), bLilac: jelly(lilac, true), bPearl: pearl(true),
  }
  Object.values(M).forEach((x) => { x.envMap = env })
  const geos = [], added = []
  const mesh = (g, mat, parent, shadow = false) => { const o = new THREE.Mesh(g, mat); o.castShadow = shadow; o.receiveShadow = true; geos.push(g); parent.add(o); added.push(o); return o }
  const sub = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); added.push(g); return g }

  // —— 珠串：沿原本繩圈的路徑一顆接一顆 ——
  {
    const bag = {}, put = (k, g) => (bag[k] ??= []).push(g), curve = strap.curve, L = curve.getLength()
    const kinds = ['bPink', 'bPearl', 'bAqua', 'love', 'bLilac', 'bPearl'], size = { bPink: 0.098, bPearl: 0.072, bAqua: 0.098, love: 0.13, bLilac: 0.086 }
    let s = 0.03, i = 0, last = 0
    while (s < L - 0.02) {
      const k = kinds[i % kinds.length], r = size[k]
      s += i ? (last + r) * (k === 'love' || kinds[(i - 1) % kinds.length] === 'love' ? 0.74 : 0.93) : r
      if (s > L - r * 0.5) break
      const p = curve.getPointAt(s / L)
      if (k === 'love') put('bPink', puff(heart(r), 0.075, 1).translate(p.x, p.y, p.z + 0.01))
      else put(k, sphere(r, p.x, p.y, p.z))
      last = r; i++
    }
    for (const k in bag) mesh(merge(bag[k]), M[k], strap.cord, true)
  }
  // —— 果凍蝴蝶（身體和觸鬚是鉻） ——
  const fly = sub(strap.hang, 0, -0.32, 0.04), wings = []
  fly.scale.setScalar(1.18)
  for (const side of [1, -1]) {
    const w = sub(fly); wings.push(w); w.userData.side = side
    // 上翅、下翅：鉻邊包著果凍面
    for (const [cx, cy, pts, mat, rim] of [
      [0.175, 0.075, loop(cut(56, 24), (t) => { const c = Math.cos(t), s = Math.sin(t), k = 1 + 0.2 * c * s; return [0.19 * c * k, 0.135 * s * k] }), M.pink, M.lilac],
      [0.13, -0.12, loop(cut(48, 20), (t) => [0.13 * Math.cos(t), 0.105 * Math.sin(t) * (1 + 0.15 * Math.cos(t))]), M.aqua, M.pink]]) {
      const tilt = cy > 0 ? 0.35 : -0.55, place = (g) => g.rotateZ(tilt * side).translate(cx * side, cy, 0)
      const xs = pts.map(([x, y]) => [x * side, y]); if (side < 0) xs.reverse()
      mesh(place(puff(xs, 0.05, 1)), mat, w, true)
      mesh(place(puff(xs.map(([x, y]) => [x * 0.55, y * 0.55]), 0.078, 1)), rim, w)
    }
  }
  mesh(merge([fill(new THREE.CapsuleGeometry(0.035, 0.22, 6, cut(16, 8))).translate(0, -0.02, 0.01), sphere(0.052, 0, 0.14, 0.01),
    ...[1, -1].flatMap((s) => [fill(new THREE.CylinderGeometry(0.007, 0.007, 0.13, 6)).rotateZ(-0.55 * s).translate(0.04 * s, 0.23, 0.01), sphere(0.024, 0.075 * s, 0.285, 0.01)])]), M.chrome, fly, true)

  // —— 機身上只放一顆大愛心（握把和鏡頭周圍留給花束，不搶） ——
  mesh(puff(heart(0.27), 0.16, 0.2).rotateZ(-0.2).translate(1.56, -0.3, faceZ(1.56, -0.3) + 0.012), M.aqua, inner)

  // —— 鈕帽：快門是立起來的愛心，轉盤和轉輪上貼星星（轉起來看得出來），小圓鈕是愛心 ——
  const top = (g, y) => g.rotateX(-Math.PI / 2).translate(0, y, 0), back = (g, z) => g.rotateY(Math.PI).translate(0, 0, -z)
  mesh(puff(heart(0.27), 0.14, 0.8).rotateX(-0.6).translate(0, 0.335, 0), M.pink, button, true)
  mesh(top(puff(star(0.2, 5, 0.52), 0.085, 0.1), 0.185), M.aqua, dial, true)
  mesh(back(puff(star(0.19, 5, 0.52), 0.08, 0.1), 0.125), M.pink, wheel)
  mesh(back(puff(heart(0.085), 0.06, 0.1), 0.076), M.lilac, dot)

  const flare = starFlare()
  return {
    flare,
    update(time) { const a = 0.34 + 0.26 * Math.sin(time * 2.1) ** 2; wings.forEach((w) => { w.rotation.y = -a * w.userData.side }) },
    dispose() { added.forEach((o) => o.removeFromParent()); geos.forEach((g) => g.dispose()); Object.values(M).forEach((x) => x.dispose()); flare.dispose() },
  }
}

// Y2K 主題專屬：桃紅透明窗、細線印刷、銀鍊手腕繩、壓克力星星吊飾、星芒閃光。
// 進到這個主題才建，離開就整組釋放，其他三套不多畫、不佔記憶體。
import * as THREE from 'three'
import { make, gridIndex, move, merge, fill, cut, clamp, smooth } from './geo.js'
import { faceZ, HY } from './body.js'
import { SHUTTER, DIAL, WHEEL, DOT } from './details.js'
import { sharedChrome } from './materials.js'
import { gel } from '../y2k/materials.js'
import { windowMat, printMat, frontPrint, backPrint, inside, FRONT, BACK, INSIDE } from './y2k-look.js'

// 充氣造型：任意星形輪廓，從中心鼓起來。前後兩面都鼓
export function puff(outline, h, back = 0.45, rings = cut(9, 4)) {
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
export const loop = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2))
export const heart = (R) => loop(cut(64, 28), (t) => [R * Math.sin(t) ** 3, R * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 16])
// 尖端磨圓的星星。k：凹進去多少
export const star = (R, points = 5, k = 0.5) => loop(cut(16, 8) * points, (t) => { const u = Math.abs(((t * points / (Math.PI * 2)) % 1) - 0.5) * 2, r = R * (k + (1 - k) * Math.pow(u, 1.5)); return [-Math.sin(t) * r, Math.cos(t) * r] })
export const sphere = (r, x = 0, y = 0, z = 0) => fill(new THREE.SphereGeometry(r, cut(24, 10), cut(16, 8))).translate(x, y, z)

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

// 透明窗的輪廓（機身正面的 x、y）：上寬下尖，順著鏡頭那一側收腰
const WINDOW = [[-1.34, 0.74], [-1.02, 0.63], [-0.89, 0.34], [-0.93, -0.02], [-1.12, -0.4], [-1.3, -0.78], [-1.51, -0.98], [-1.69, -0.86], [-1.79, -0.46], [-1.8, 0.12], [-1.68, 0.57]]
const outlineCurve = () => new THREE.CatmullRomCurve3(WINDOW.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal')
// 鼓起的透明殼：從中心往輪廓一圈一圈鋪
function dome() {
  const n = cut(96, 44), rings = cut(16, 8), curve = outlineCurve(), C = [-1.36, -0.08], pos = [], uv = [], aS = [], index = []
  const edge = curve.getSpacedPoints(n).slice(0, n)
  for (let j = 0; j <= rings; j++) {
    const s = Math.sin(j / rings * Math.PI / 2)
    for (let i = 0; i < n; i++) {
      const x = C[0] + (edge[i].x - C[0]) * s, y = C[1] + (edge[i].y - C[1]) * s
      pos.push(x, y, faceZ(x, y) + 0.012 + 0.13 * Math.pow(1 - Math.pow(s, 3.2), 0.55)); uv.push(x, y); aS.push(s)
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n; index.push(a, c, b, b, c, d) }
  const g = make(pos, null, uv, index)
  if (g.attributes.normal.getZ(n * 2) < 0) { const ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const q = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = q } g.computeVertexNormals() }
  g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1))
  return g
}
const ringTube = (r, lift, grow = 1) => {
  const curve = outlineCurve(), pts = curve.getSpacedPoints(cut(72, 36)).slice(0, -1).map((p) => { const x = -1.36 + (p.x + 1.36) * grow, y = -0.08 + (p.y + 0.08) * grow; return new THREE.Vector3(x, y, faceZ(x, y) + lift) })
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), cut(160, 80), r, cut(8, 5), true)
}
// 貼在機身面上的印刷薄片。back：背面，area 是從背後看過去的範圍
function skin(area, back) {
  const [x0, y0, w, h] = area, nx = cut(20, 10), ny = cut(24, 12), pos = [], uv = [], index = []
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + w * i / nx, y = y0 + h * j / ny, z = faceZ(x, y) + 0.004
    pos.push(x, y, back ? -z : z); uv.push(back ? 1 - i / nx : i / nx, j / ny)
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; back ? index.push(a, c, b, b, c, d) : index.push(a, b, c, b, d, c) }
  return make(pos, null, uv, index)
}
// 翻面的複本接在原幾何前面：單面材質就能畫出雙面的樣子（先背面、後正面），不用多編雙面的著色程式
function bothSides(g) {
  const a = g.index ? g.toNonIndexed() : g, b = a.clone()
  for (const k in b.attributes) { const at = b.attributes[k], n = at.itemSize, v = at.array; for (let t = 0; t < at.count; t += 3) for (let c = 0; c < n; c++) { const i = (t + 1) * n + c, j = (t + 2) * n + c, q = v[i]; v[i] = v[j]; v[j] = q } }
  b.attributes.normal.array.forEach((x, i, v) => { v[i] = -x })
  if (a !== g) g.dispose()
  return merge([b, a])
}
// 吊飾：圓角五角星的透明壓克力片，裡面埋一片銀箔，上面穿一個環（跟手機那顆同一套）
function pendant() {
  const shape = new THREE.Shape(), n = 5 * cut(12, 8)
  for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, r = 0.132 + 0.123 * (0.5 + 0.5 * Math.cos(5 * t)) ** 1.6; shape[i ? 'lineTo' : 'moveTo'](r * Math.sin(t), r * Math.cos(t)) }
  const core = new THREE.ShapeGeometry(shape).scale(0.57, 0.57, 1), hole = new THREE.Path(); hole.absarc(0, 0.18, 0.05, 0, Math.PI * 2, true); shape.holes.push(hole)
  const shell = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelThickness: 0.034, bevelSize: 0.022, bevelSegments: cut(3, 2), curveSegments: cut(8, 4) }).translate(0, 0, -0.02)
  return { shell, core }
}

export function createY2k({ env, inner, strap, button, dial, wheel, dot }) {
  const acrylic = (alpha) => { const m = gel('#ff1586', { alpha, glow: 0.75, deep: 0.4 }); m.envMapIntensity = 1.1; return m } // glow 一樣才會共用著色程式
  const board = inside(), front = frontPrint(), back = backPrint()
  const M = {
    window: windowMat(env, board, INSIDE), pink: acrylic(0.82), ice: acrylic(0.6), chrome: sharedChrome(0), chain: sharedChrome(1),
    gap: sharedChrome(0, { color: '#120c18', metalness: 0, roughness: 0.4 }), foil: sharedChrome(0, { color: '#f2eefc', metalness: 0.92, roughness: 0.26, emissive: '#47062a' }),
    front: printMat(front), back: printMat(back),
  }
  M.ice.depthWrite = false
  for (const k of ['pink', 'ice', 'chrome', 'chain', 'gap', 'foil']) M[k].envMap = env
  const geos = [], added = []
  const mesh = (g, mat, parent, shadow = false) => { const o = new THREE.Mesh(g, mat); o.castShadow = shadow; o.receiveShadow = true; geos.push(g); parent.add(o); added.push(o); return o }
  const sub = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); added.push(g); return g }

  // —— 握把位置的桃紅透明窗：鉻細框、外面一圈黑縫 ——
  mesh(dome(), M.window, inner)
  mesh(ringTube(0.022, 0.02), M.chrome, inner, true)
  mesh(ringTube(0.009, 0.004, 1.05), M.gap, inner)
  // —— 細線印刷 ——
  mesh(skin(FRONT, false), M.front, inner)
  mesh(skin(BACK, true), M.back, inner)

  // —— 銀鍊手腕繩：沿原本繩圈的路徑一節接一節，跟著繩子彎 ——
  {
    const curve = strap.curve, L = curve.getLength(), step = 0.098, count = Math.floor(L / step), links = [], Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), twist = new THREE.Quaternion()
    const link = new THREE.TorusGeometry(0.047, 0.0145, cut(8, 5), cut(18, 10)).scale(0.78, 1.35, 1)
    for (let i = 0; i <= count; i++) {
      const u = i / count, p = curve.getPointAt(u)
      q.setFromUnitVectors(Y, curve.getTangentAt(u)).multiply(twist.setFromAxisAngle(Y, i % 2 ? Math.PI / 2 + 0.3 : 0.3))
      links.push(link.clone().applyQuaternion(q).translate(p.x, p.y, p.z))
    }
    link.dispose(); mesh(merge(links), M.chain, strap.cord, true)
  }
  // —— 吊飾 ——
  const charm = sub(strap.hang, 0, -0.34, 0.02); charm.scale.setScalar(1.2)
  const { shell, core } = pendant()
  mesh(bothSides(shell), M.ice, charm, true).renderOrder = 5
  mesh(bothSides(core), M.foil, charm)
  mesh(new THREE.TorusGeometry(0.063, 0.012, cut(8, 5), cut(32, 16)).rotateY(Math.PI / 2).translate(0, 0.227, 0), M.chrome, charm, true)

  // —— 鈕帽：鉻圈包一顆桃紅壓克力圓面 ——
  const jewel = (R, h, parent, place, shadow = false) => {
    mesh(place(new THREE.TorusGeometry(R, R * 0.14, cut(10, 6), cut(48, 24)).rotateX(-Math.PI / 2)), M.chrome, parent)
    mesh(place(new THREE.SphereGeometry(R * 0.96, cut(32, 16), cut(10, 6), 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / R, 1)), M.pink, parent, shadow)
  }
  jewel(0.17, 0.085, button, (g) => g.translate(0, 0.192, 0), true)
  jewel(0.082, 0.045, dial, (g) => g.translate(0, 0.178, 0))
  jewel(0.078, 0.04, wheel, (g) => g.rotateX(-Math.PI / 2).translate(0, 0, -0.118))
  jewel(0.052, 0.03, dot, (g) => g.rotateX(-Math.PI / 2).translate(0, 0, -0.07))

  const flare = starFlare()
  return {
    flare,
    update(time) { charm.rotation.y = 0.3 * Math.sin(time * 1.3) },
    dispose() { added.forEach((o) => o.removeFromParent()); geos.forEach((g) => g.dispose()); Object.values(M).forEach((x) => x.dispose()); [board, front, back, flare].forEach((t) => t.dispose()) },
  }
}

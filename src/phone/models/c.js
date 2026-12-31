// 丙「銀粉辣妹機」正式模型：銀色金屬漆＋一塊桃紅半透明的小掀蓋機。介面照 docs/分工/第九輪_三支都做.md
// 座標：機身中心在原點，正面朝 +z；螢幕是低解析度點陣，圖由外面換 screens.*.material.map
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { make, gridIndex } from '../../camera/geo.js'
import { LCD, silver, windowMat, bezelMat, lcdMat, chrome, rubber, keyMat, printMat, acrylic, studio, backdropMesh } from './c-look.js'
import { inside, lidPrint, keyPrint, basePrint, topPrint, outerLcd, mainLcd, KEYS, NAV } from './c-art.js'

const TAU = Math.PI * 2, HY = 1.47, OPEN = THREE.MathUtils.degToRad(158), { lerp, clamp } = THREE.MathUtils
const V = (x, y, z) => new THREE.Vector3(x, y, z)
// 細緻度：分段數一起乘；min 是再低就看得出稜角的下限
const DETAIL = { high: 1, mid: 0.84, low: 0.56 }; let D = 1
const seg = (n, min = 3) => Math.max(Math.min(n, min), Math.round(n * D))

// —— 造型工具：一條封閉輪廓，知道任何一點離中心多遠（0 中心、1 邊緣）——
class Shape {
  constructor(points, cx = 0, cy = 0, smooth = true) {
    const c = smooth ? new THREE.CatmullRomCurve3(points.map(([x, y]) => V(x - cx, y - cy, 0)), true, 'centripetal').getSpacedPoints(480) : points.map(([x, y]) => V(x - cx, y - cy, 0))
    const N = 720, R = (this.R = new Float32Array(N)), a = c.map((p) => [(Math.atan2(p.y, p.x) + TAU) % TAU, p.length()]).sort((p, q) => p[0] - q[0]); let k = 0
    for (let i = 0; i < N; i++) { const t = i / N * TAU; while (k < a.length && a[k][0] < t) k++; const p = a[(k - 1 + a.length) % a.length], q = a[k % a.length], w = (q[0] - p[0] + TAU) % TAU || 1; R[i] = p[1] + (q[1] - p[1]) * (((t - p[0] + TAU) % TAU) / w) }
    this.cx = cx; this.cy = cy
  }
  at(t) { const f = ((t / TAU) % 1 + 1) % 1 * 720, i = Math.floor(f); return this.R[i % 720] + (this.R[(i + 1) % 720] - this.R[i % 720]) * (f - i) }
  s(x, y) { x -= this.cx; y -= this.cy; const r = Math.hypot(x, y); return r < 1e-6 ? 0 : r / this.at(Math.atan2(y, x)) }
  grad(x, y) { const e = 4e-3; return [(this.s(x + e, y) - this.s(x - e, y)) / (2 * e), (this.s(x, y + e) - this.s(x, y - e)) / (2 * e)] }
  point(t, k = 1) { const r = this.at(t) * k; return [this.cx + Math.cos(t) * r, this.cy + Math.sin(t) * r] }
}
// 鼓起來的殼：底邊有小圓角，側面直立一小段，再順順地鼓到 T。p 越大正面越平，m 越大邊越飽滿
function shell(shape, { T, zb = 0.06, z0 = 0, lip = 0.03, p = 3, m = 2.2, rings = 36, n = 160, min = 18 }) {
  rings = seg(rings, 4); n = seg(n, min); const R = seg(5, 2)
  const rows = Array.from({ length: R + 1 }, (_, i) => { const a = i / R * Math.PI / 2; return [z0 + lip * (1 - Math.cos(a)), Math.sin(a), -Math.cos(a), -lip * (1 - Math.sin(a))] }) // 高度、往外的法線、往下的法線、往內縮多少
  const pos = [], nor = [], uv = [], edge = [], put = (x, y, z, nx, ny, nz, s = 1) => { const l = Math.hypot(nx, ny, nz) || 1; pos.push(x, y, z); nor.push(nx / l, ny / l, nz / l); uv.push(x, y); edge.push(s) }
  const dir = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * TAU, [x, y] = shape.point(t), g = shape.grad(...shape.point(t, 0.995)), l = Math.hypot(...g); return { t, x, y, gx: g[0] / l, gy: g[1] / l } })
  for (const [z, no, nz, off] of rows) for (const d of dir) put(d.x + d.gx * off, d.y + d.gy * off, z, d.gx * no, d.gy * no, nz)
  for (let j = 0; j <= rings; j++) {
    const f = j / rings * Math.PI / 2, s = Math.pow(Math.cos(f), 2 / p) * (j === rings ? 0 : 1), Z = Math.pow(Math.sin(f), 2 / m), z = zb + (T - zb) * Z
    for (const d of dir) { const [x, y] = shape.point(d.t, s), g = s > 0.05 ? shape.grad(x, y) : [0, 0], a = p * Math.pow(s, p - 1); put(x, y, z, g[0] * a, g[1] * a, m * Math.pow(Z, m - 1) / (T - zb) + (j ? 1e-4 : 0), s) }
  }
  const g = make(pos, nor, uv, gridIndex(n + 1, rows.length + rings + 1)); g.setAttribute('aS', new THREE.Float32BufferAttribute(edge, 1)); return g
}
// 前後翻面
function flip(g) { const P = g.attributes.position, N = g.attributes.normal, ix = g.index.array; for (let i = 0; i < P.count; i++) { P.setZ(i, -P.getZ(i)); N.setZ(i, -N.getZ(i)) } for (let t = 0; t < ix.length; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]]; return g }
const top = (shape, { T, zb = 0.06, p = 3, m = 2.2 }) => (x, y) => zb + (T - zb) * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, shape.s(x, y)), p)), 1 / m)
// 把平的零件貼到弧面上
function drape(g, F, lift = 0) {
  const P = g.attributes.position, N = g.attributes.normal, e = 4e-3
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), gx = (F(x + e, y) - F(x - e, y)) / (2 * e), gy = (F(x, y + e) - F(x, y - e)) / (2 * e), nz = N.getZ(i), n = V(N.getX(i) - gx * nz, N.getY(i) - gy * nz, nz).normalize(); P.setZ(i, P.getZ(i) + F(x, y) + lift); N.setXYZ(i, n.x, n.y, n.z) }
  return g
}
// 一塊長方形的薄皮（印刷用），uv 鋪滿 0～1
function skin(x0, y0, w, h, F = () => 0, lift = 0.002, nx = seg(32), ny = nx) {
  const pos = [], nor = [], uv = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { pos.push(x0 + i / nx * w, y0 + j / ny * h, 0); nor.push(0, 0, 1); uv.push(i / nx, j / ny) }
  return drape(make(pos, nor, uv, gridIndex(nx + 1, ny + 1)), F, lift)
}
function wire(shape, F, r, k = 1, n = seg(200), lift = 0) { // 沿輪廓的一條細線（飾條、接縫）
  const pts = Array.from({ length: n }, (_, i) => { const [x, y] = shape.point(i / n * TAU, k); return V(x, y, F(x, y) + lift) }); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), n, r, seg(8, 5), true)
}
const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg(n, 14))
const pill = (w, h, k = 2.6, n = 48) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** (2 / k) * w / 2, Math.sign(s) * Math.abs(s) ** (2 / k) * h / 2] })
const turnPts = (pts, a, x = 0, y = 0) => pts.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)])

// —— 輪廓：上寬、收腰、底部圓。左右對稱 ——
const SIDE = [[0.42, 1.44], [0.68, 1.36], [0.82, 1.12], [0.875, 0.72], [0.845, 0.3], [0.775, -0.12], [0.735, -0.5], [0.725, -0.85], [0.655, -1.16], [0.46, -1.4], [0.2, -1.5]]
const BODY = new Shape([...SIDE, [0, -1.52], ...[...SIDE].reverse().map(([x, y]) => [-x, y]), [0, 1.45]])
// 逗號形的透明窗：大頭在上，尾巴沿著腰線往左下甩
const WIN = new Shape([[0, 1.2], [0.36, 1.14], [0.61, 0.9], [0.67, 0.55], [0.56, 0.2], [0.33, -0.04], [0.06, -0.24], [-0.14, -0.5], [-0.3, -0.84], [-0.4, -1.02], [-0.47, -0.86], [-0.52, -0.5], [-0.58, -0.1], [-0.65, 0.3], [-0.67, 0.66], [-0.58, 0.96], [-0.34, 1.15]], -0.05, 0.5)
const LID = { T: 0.4, zb: 0.09, p: 3.1, m: 2.1 }, BASE = { T: 0.44, zb: 0.12, p: 3.4, m: 2.3 }
const WINTOP = { T: 0.04, zb: 0.004, p: 7, m: 2 }

export function createModel({ renderer, quality = 'high' }) {
  D = DETAIL[quality] ?? 1
  const group = new THREE.Group(), body = new THREE.Group(), S = studio(renderer, quality), env = S.env, trash = [], T = (t) => { trash.push(t); return t }
  group.add(body)
  const M = {
    lid: silver(env, 'lid'), base: silver(env, 'base'), plate: silver(env, 'plate', { tone: 0.36, lift: 0.4 }), deck: silver(env, 'plate', { tone: 0.3, lift: 0.46 }), chrome: chrome(env), rubber: rubber(env, '#6d6878'),
    pink: acrylic(env, '#ff1686'), led: acrylic(env, '#ff1686'), key: keyMat(env, T(keyPrint())), nav: acrylic(env, '#ff2a92', 0.8), window: windowMat(env, T(inside())), bezel: bezelMat(env),
    outer: lcdMat(env, T(outerLcd()), { ...LCD, res: [72, 48], shine: 0.07 }), main: lcdMat(env, T(mainLcd()), { w: 0.9635, h: 1.26, r: 0.025, res: [104, 136] }),
  }
  const print = (t) => (M['print' + trash.length] = printMat(T(t)))
  // 會動或要單獨點的零件用 mesh；不動的先丟進 still，最後同一種材質合成一個，省 draw call
  const mesh = (g, m, parent, part = null, shadow = true) => { const o = new THREE.Mesh(T(g), m); o.castShadow = shadow; o.receiveShadow = true; o.userData.part = part; if (part === null) o.raycast = () => {}; parent.add(o); return o }
  const pile = new Map(), still = (g, m, parent, part) => { const id = [m.uuid, parent.uuid, part].join(); if (!pile.has(id)) pile.set(id, { m, parent, part, list: [] }); pile.get(id).list.push(g) }
  const at = (g, x, y, z = 0) => g.translate(x, y, z), lidTop = top(BODY, LID), winTop = top(WIN, WINTOP), glassTop = (x, y) => lidTop(x, y) + winTop(x, y)

  // —— 下片 ——
  const base = new THREE.Group(); body.add(base)
  still(flip(shell(BODY, { ...BASE, rings: 34, n: 150 })), M.base, base, 'base')
  // 內面的平板。法線微微外彎、整片偏一點（ny0），銀面才有明暗流動，也才照得到柔光箱
  const face = (z, ny0, bend) => { const pos = [], nor = [], uv = [], n = seg(150); for (let j = 0; j <= 4; j++) for (let i = 0; i <= n; i++) { const [x, y] = BODY.point(i / n * TAU, 0.975 * (1 - j / 4)), a = ny0 + y * bend, l = Math.hypot(x * 0.3, a, 1); pos.push(x, y, z); nor.push(x * 0.3 / l, a / l, 1 / l); uv.push(x, y) } return make(pos, nor, uv, gridIndex(n + 1, 5)) }
  still(face(-0.008, 0.02, 0.1), M.deck, base, 'base')
  const outline = (t, k) => BODY.point(t, k)
  still(skin(-0.9, -1.5, 1.8, 1.6, () => -0.008, 0.002, 1, 1), print(basePrint(0, outline)), base, null)
  still(skin(-0.9, 0.1, 1.8, 1.38, () => -0.008, 0.002, 1, 1), print(basePrint(1, outline)), base, null)

  // —— 按鍵：每顆一個物件，原點在鍵中心，沿 z 往下壓；印刷用的 uv 留在機身座標 ——
  const keys = {}, NAME = { call: 'call', end: 'end', C: 'clr' }
  for (const k of KEYS) {
    const id = k.d ?? NAME[k.icon] ?? (k.x < 0 ? 'softL' : 'softR'), o = mesh(at(shell(new Shape(turnPts(pill(k.w, k.h, k.k ?? 2.3), k.a, k.x, k.y), k.x, k.y), { T: 0.062, zb: 0.022, z0: -0.05, lip: 0.008, p: 2.6, m: 2, rings: 8, n: 40 }), -k.x, -k.y), M.key, base, 'key:' + id)
    o.position.set(k.x, k.y, 0); keys[id] = { object: o, travel: 0.03 }
  }
  const nav = new Shape(pill(NAV.w, NAV.h, 2.2)), ok = new Shape(pill(0.25, 0.17, 2.1)), pad = mesh(shell(nav, { T: 0.085, zb: 0.03, z0: -0.05, lip: 0.01, p: 2.8, rings: 14, n: 80 }), M.nav, base, 'key:nav'), mid = mesh(shell(ok, { T: 0.115, zb: 0.09, z0: 0.02, lip: 0.01, p: 2.6, rings: 9, n: 44 }), M.chrome, base, 'key:ok')
  pad.position.y = mid.position.y = NAV.y; keys.ok = { object: mid, travel: 0.018 }
  for (const [id, tilt] of Object.entries({ up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] })) keys[id] = { object: pad, travel: 0.02, tilt }
  still(at(wire(nav, () => 0.012, 0.016, 1.07, seg(90)), 0, NAV.y), M.chrome, base, 'base')

  // —— 上片外側 ——
  const hinge = new THREE.Group(), lid = new THREE.Group(); hinge.position.y = HY; lid.position.y = -HY; body.add(hinge); hinge.add(lid)
  still(shell(BODY, { ...LID, rings: 44, n: 180 }), M.lid, lid, 'lid')
  still(drape(shell(WIN, { ...WINTOP, z0: -0.03, lip: 0.004, rings: 22, n: 170, min: 150 }), lidTop), M.window, lid, 'lid')
  still(wire(WIN, lidTop, 0.0125, 1.012, seg(220, 170), 0.002), M.chrome, lid, 'lid')
  still(skin(-0.6, -1.32, 1.24, 1.24, lidTop, 0.0025), print(lidPrint()), lid, null)
  const LED = { x: 0.6, y: -0.02 }, led = new Shape(turnPts(pill(0.15, 0.06, 2), -0.75, LED.x, LED.y), LED.x, LED.y)
  still(drape(shell(led, { T: 0.03, zb: 0.006, z0: -0.02, lip: 0.004, p: 2.4, rings: 8, n: 32 }), lidTop), M.led, lid, 'lid'); still(wire(led, lidTop, 0.007, 1.1, seg(36)), M.chrome, lid, 'lid')
  const outer = (() => { const g = skin(-LCD.w / 2, -LCD.h / 2, LCD.w, LCD.h, () => 0, 0, seg(18), seg(12)).rotateZ(-LCD.a).translate(LCD.x, LCD.y, 0); return mesh(drape(g, glassTop, 0.0015), M.outer, lid, 'lid', false) })()

  // —— 上片內側：用打開後看到的方向來做（y 往上、z 朝觀眾，原點在轉軸）——
  const inner = new THREE.Group(); inner.position.y = HY; inner.rotation.x = Math.PI; lid.add(inner)
  const plate = face(0.008, -0.3, 0.09), P = plate.attributes.position, N = plate.attributes.normal, ix = plate.index.array
  for (let i = 0; i < P.count; i++) { P.setY(i, HY - P.getY(i)); N.setY(i, -N.getY(i)) } for (let t = 0; t < ix.length; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]]
  still(plate, M.plate, inner, 'lid')
  const frame = new Shape([[0, 0.66], [0.42, 0.68], [0.57, 0.78], [0.62, 1.3], [0.6, 1.9], [0.5, 2.1], [0, 2.18], [-0.5, 2.1], [-0.6, 1.9], [-0.62, 1.3], [-0.57, 0.78], [-0.42, 0.68]], 0, 1.4)
  still(shell(frame, { T: 0.03, zb: 0.012, z0: -0.01, lip: 0.005, p: 14, rings: 12, n: 120 }), M.bezel, inner, 'screen'); still(wire(frame, () => 0.012, 0.012, 1.012, seg(140)), M.chrome, inner, 'lid')
  const main = mesh(skin(-0.9635 / 2, 1.42 - 0.63, 0.9635, 1.26, () => 0.031, 0, 1, 1), M.main, inner, 'screen', false)
  still(skin(-0.9, 0, 1.8, 3, () => 0.008, 0.002, 1, 1), print(topPrint(outline)), inner, null)

  // —— 轉軸：五節，露出來。桃紅兩節跟上片，銀的跟下片 ——
  const barrel = (x, len, r, m, parent, y, part) => { const e = 0.022, g = lathe([[0, -len / 2], [r - e, -len / 2], [r - e * 0.3, -len / 2 + e * 0.3], [r, -len / 2 + e], [r, len / 2 - e], [r - e * 0.3, len / 2 - e * 0.3], [r - e, len / 2], [0, len / 2]], D < 0.7 ? 60 : 48).rotateZ(Math.PI / 2); g.computeVertexNormals(); still(at(g, x, y), m, parent, part) }
  barrel(0, 0.4, 0.165, M.base, base, HY, 'base')
  for (const s of [1, -1]) { barrel(s * 0.36, 0.28, 0.16, M.pink, hinge, 0, 'lid'); barrel(s * 0.605, 0.17, 0.165, M.base, base, HY, 'base'); still(at(lathe([[0, 0.03], [0.05, 0.03], [0.06, 0.02], [0.075, 0.02], [0.085, 0.035], [0.12, 0.03], [0.135, 0]], 36).rotateZ(-s * Math.PI / 2), s * 0.69, HY), M.chrome, base, 'base') }

  // —— 粗短天線：銀套筒不動，軟膠桿和桃紅頭可以拉出來，底下是一截鉻桿 ——
  const mast = new THREE.Group(), rod = new THREE.Group(); mast.position.set(0.56, 1.3, -0.25); mast.rotation.z = -0.05; base.add(mast); mast.add(rod)
  still(lathe([[0.13, 0], [0.138, 0.06], [0.135, 0.34], [0.12, 0.38], [0.1, 0.385], [0.05, 0.38]]), M.base, mast, 'antenna')
  still(lathe([[0.05, 0.362], [0.098, 0.36], [0.102, 0.4], [0.094, 0.72], [0.09, 0.74], [0, 0.74]]), M.rubber, rod, 'antenna')
  for (let i = 0; i < 4; i++) still(new THREE.TorusGeometry(0.1 - i * 0.0015, 0.007, seg(8, 5), seg(36, 14)).rotateX(Math.PI / 2).translate(0, 0.45 + i * 0.045, 0), M.rubber, rod, 'antenna')
  still(lathe([[0.092, 0.73], [0.098, 0.76], [0.094, 0.84], [0.07, 0.895], [0.035, 0.915], [0, 0.92]], 40), M.pink, rod, 'antenna')
  still(lathe([[0.034, -0.32], [0.034, 0.1], [0.044, 0.11], [0.044, 0.38]], 20), M.chrome, rod, 'antenna')

  // —— 側邊：側鍵、防滑條、吊飾孔 ——
  const side = (y) => { let x = 0.4; while (BODY.s(x, y) < 1) x += 0.002; return x }
  const button = mesh(new THREE.CapsuleGeometry(0.045, 0.3, seg(6), seg(16, 8)).scale(0.75, 1, 1), M.chrome, base, 'button'); button.position.set(side(0.66), 0.66, -0.13)
  for (let i = 0; i < 6; i++) { const y = 0.14 - i * 0.085; for (const s of [1, -1]) still(at(new THREE.CapsuleGeometry(0.022, 0.13, seg(5), seg(10, 6)).rotateX(Math.PI / 2), s * (side(y) - 0.012), y, -0.14), M.rubber, base, 'base') }
  const eye = V(side(1.1) + 0.018, 1.1, -0.2); still(new THREE.TorusGeometry(0.042, 0.013, seg(10, 6), seg(28, 14)).translate(eye.x, eye.y, eye.z), M.chrome, base, 'base')

  for (const { m, parent, part, list } of pile.values()) {
    for (const g of list) { g.deleteAttribute('occ'); if (m !== M.window && m !== M.bezel) g.deleteAttribute('aS') }
    const g = list.length > 1 ? mergeGeometries(list) : list[0]; if (list.length > 1) list.forEach((x) => x.dispose())
    mesh(g, m, parent, part, part !== null && m !== M.window && m !== M.bezel)
  }

  // 外蓋上哪裡可以貼：螢幕座、窗的鉻邊、來電燈、喇叭孔和邊緣不行
  function surface(x, y) {
    if (BODY.s(x, y) > 0.93) return null
    const w = WIN.s(x, y), dx = x - LCD.x, dy = y - LCD.y, c = Math.cos(LCD.a), s = Math.sin(LCD.a)
    if (Math.abs(w - 1.01) < 0.045 || led.s(x, y) < 1.5) return null
    if (Math.abs(c * dx - s * dy) < LCD.w / 2 + 0.07 && Math.abs(s * dx + c * dy) < LCD.h / 2 + 0.07) return null
    const ring = Math.hypot(x - 0.08, y + 0.6); if (ring > 0.57 && ring < 0.74 && y < -1.12 && Math.abs(x - 0.08) < 0.32) return null
    const F = w < 1 ? glassTop : lidTop, e = 4e-3
    return { position: V(x, y, F(x, y)), normal: V((F(x - e, y) - F(x + e, y)) / (2 * e), (F(x, y - e) - F(x, y + e)) / (2 * e), 1).normalize() }
  }
  const backdrop = backdropMesh(), sky = backdrop.material.uniforms
  // k 小於 0 是闔到底的回彈：蓋子不能穿進機身，改成整支點一下頭；大於 1 蓋子多彈開一點
  function pose(k) {
    const u = clamp(k, 0, 1), arc = Math.sin(u * Math.PI)
    hinge.rotation.x = -OPEN * Math.max(0, k)
    body.rotation.x = -(Math.PI - OPEN) / 2 * u + Math.min(0, k) * 0.7 + Math.max(0, k - 1) * 0.5
    body.scale.setScalar(lerp(1.05, 0.69, u) * (1 - 0.06 * arc)); body.position.set(-0.1 * (1 - u), -lerp(0.34, 1.02, u), -0.2 * arc)
    sky.uShade.value.set(0.09, -0.1 - 0.02 * u, 0.44 - 0.06 * u, 0.86 + 0.06 * u)
  }
  pose(0)
  return {
    finish: {
      body: [M.lid, M.base, M.plate, M.deck], accent: [M.pink, M.led],
      ink: Object.entries(M).filter(([name]) => name.startsWith('print')).map(([, material]) => material),
      window: [M.window], pad: M.nav, chrome: M.chrome,
    },
    group, lights: S.lights, backdrop, pose, screens: { main: { mesh: main, material: M.main }, outer: { mesh: outer, material: M.outer } }, keys,
    antenna: { object: rod, travel: 0.5 }, button: { object: button, travel: 0.028, axis: V(-1, 0, 0) }, hook: { parent: base, position: eye.clone() }, surface, lid,
    update(dt, time) { sky.uTime.value = time; M.led.emissiveIntensity = 0.9 * Math.max(0, Math.sin(time * 1.6)) ** 6 }, // 小燈慢慢呼吸
    dispose() { trash.forEach((t) => t.dispose()); Object.values(M).forEach((m) => m.dispose()); backdrop.geometry.dispose(); backdrop.material.dispose(); S.dispose(); group.removeFromParent(); S.lights.removeFromParent(); backdrop.removeFromParent() },
  }
}

// 乙「透明果凍機」正式模型。介面見 docs/分工/第九輪_三支都做.md，三支一樣，欄位名稱不要改
//   座標：闔上時正面朝 +Z、轉軸在上緣；lid（surface 的座標）和機身用同一套座標
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createContacts } from '../../y2k/studio.js'
import { studio, gel, tint, glassy, striped, solid, silver, rubber, seam, backdrop, shadow, WINDOW, ARC } from './b-look.js'
import { board, keyAtlas, print, innerPrint, sticker, KEYS } from './b-draw.js'

const PI = Math.PI, AXIS = { y: 1.74, z: -0.06 }, OPEN = (158 / 180) * PI
const LT = 0.38, BT = 0.4, Q = 2.7, DECK = -0.115, SPLIT = -0.15, UP = 0.035 // 蓋子厚、機身背厚、飽滿度、按鍵面、機身分模線、內面往蓋子裡縮
const DETAIL = { high: 1, mid: 0.66, low: 0.45 }

// 一種「形」：每個高度的半寬 W(y)，兩端各自收圓。厚度也從這裡算，所以面、接縫、飾條都貼得準
function form({ lo, hi, nLo = 2.6, nHi = 5, m = 2, p = 3, W, inset = 0 }) {
  const a = lo + inset, b = hi - inset, mid = (a + b) / 2, half = (b - a) / 2
  const end = (y) => { const Y = (y - mid) / half; return Math.max(0, 1 - Math.abs(Y) ** (Y < 0 ? nLo : nHi)) }
  const w = (y) => Math.max(1e-4, (W(y) - inset) * end(y) ** (1 / m)), G = (x, y) => Math.max(0, (1 - Math.min(1, Math.abs(x / w(y))) ** p) * end(y))
  return { a, b, mid, half, w, G, z: (x, y, T, q) => T * G(x, y) ** (1 / q), inset: (d) => form({ lo, hi, nLo, nHi, m, p, W, inset: inset + d }) }
}
function normalAt(f, x, y, T, q) { const e = 1e-4, h = f.z(x, y, T, q), n = new THREE.Vector3(-(f.G(x + e, y) - f.G(x - e, y)) / (2 * e), -(f.G(x, Math.min(f.b, y + e)) - f.G(x, Math.max(f.a, y - e))) / (2 * e), (q * h ** (q - 1)) / T ** q); return n.normalize() }
const bump = (y, c, s) => Math.exp(-(((y - c) / s) ** 2))
const waist = (y) => 0.9 + 0.035 * y - 0.035 * bump(y, -0.35, 0.65) + 0.025 * bump(y, 1.0, 0.7) // 肩寬、腰微收、往下漸窄
const BASE = form({ lo: -1.98, hi: 1.66, nLo: 4.6, nHi: 16, m: 2.3, W: waist }), LID = form({ lo: -1.6, hi: 1.6, nLo: 4, nHi: 14, m: 2.3, W: (y) => waist(y) + 0.012 })
const FACE = form({ lo: -1.6, hi: 1.6, nLo: 14, nHi: 4, m: 2.3, W: (y) => waist(-y) + 0.012 }).inset(0.075)

const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)))
// 棚燈、材質、畫好的圖每個 renderer 只做一次、一直留著：換機再換回來時不用重編著色程式（那要好幾秒）。數量固定，不會越換越多
const shelf = new WeakMap(), once = (renderer, name, make) => { let s = shelf.get(renderer); if (!s) shelf.set(renderer, (s = new Map())); if (!s.has(name)) s.set(name, make()); return s.get(name) }
const merge = (l) => { const flat = l.map((g) => (g.index ? g.toNonIndexed() : g)), out = mergeGeometries(flat); for (const g of new Set([...l, ...flat])) g.dispose(); return out }

export function createModel({ renderer, quality = 'high', materialOwner = renderer }) {
  const D = DETAIL[quality] ?? 1, high = quality === 'high', low = quality === 'low', n = (v, min = 3) => Math.max(min, Math.round(v * D))
  const env = once(renderer, 'env', () => studio(renderer)).texture, trash = new Set(), keep = (o) => (trash.add(o), o)

  // ── 基本形狀 ──
  // 鼓起的面：T 厚度、q 越大越飽滿、side 朝哪邊、from～to 只做這段高度
  function skin(f, T, q = Q, { side = 1, z = 0, rows = 84, cols = 52, lift = 0, from = f.a, to = f.b } = {}) {
    rows = n(rows, 6); cols = n(cols, 8); const pos = [], nor = [], uv = [], ix = [], back = (y) => Math.asin(Math.max(-1, Math.min(1, (y - f.mid) / f.half))) / PI, s0 = back(from), s1 = back(to)
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const y = f.mid + f.half * Math.sin((s0 + ((s1 - s0) * j) / rows) * PI) * 0.99995, x = f.w(y) * Math.sin((i / cols - 0.5) * PI), h = f.z(x, y, T, q), v = normalAt(f, x, y, T, q)
      if (i === 0 || i === cols) { v.x = (i ? 1 : -1) * Math.max(Math.abs(v.x), 1e-3); v.z = 0; v.normalize() }
      pos.push(x + v.x * lift, y + v.y * lift, z + (h + v.z * lift) * side); nor.push(v.x, v.y, v.z * side); uv.push((x + 1) / 2, (y + 2) / 4)
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; side > 0 ? ix.push(a, b, d, a, d, c) : ix.push(a, d, b, a, c, d) }
    const g = new THREE.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g
  }
  const tube = (pts, r, closed = false, seg = 120, around = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), n(seg, 12), r, n(around, 4), closed)
  const rod = (r, h, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n(28, 10)), lathe = (pts, seg = 36) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n(seg, 10)) // 沿 Y，點由下往上
  const coil = (turns, r, len, wire) => tube(Array.from({ length: turns * 12 + 1 }, (_, i) => { const a = (i / 12) * 2 * PI; return new THREE.Vector3(Math.cos(a) * r, (len * i) / (turns * 12), Math.sin(a) * r) }), wire, false, turns * 20, 6)
  // 有圓角的盒子
  function slab(w, h, d, r = 0.03, bevel = 0.008) { const s = new THREE.Shape(), X = w / 2 - bevel, Y = h / 2 - bevel; r = Math.min(r, X, Y); for (const [x, y, a] of [[X - r, -Y + r, -PI / 2], [X - r, Y - r, 0], [-X + r, Y - r, PI / 2], [-X + r, -Y + r, PI]]) s.absarc(x, y, r, a, a + PI / 2); return new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: low || bevel < 0.005 ? 1 : 2, curveSegments: n(r > 0.1 ? 12 : 5, 2) }).translate(0, 0, bevel) }

  // ── 材質 ──
  const T = once(renderer, high ? 'maps' : 'maps-s', () => ({ pcb: board(), key: keyAtlas(), print: print(high ? 768 : 448), inner: innerPrint((y) => FACE.w(y) - 0.075, high ? 640 : 448), sticker: sticker() }))
  // 同一台 renderer 上可能同時有編輯與匯出兩支手機。共用貼圖，分開保留換色 uniform。
  const M = once(materialOwner, high ? 'mats' : 'mats-s', () => { const decal = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1 }); return {
    white: striped({ cut: 'smile' }), plate: striped({ inner: true }), tray: striped(), steel: silver('#f6fafb', 0.2), chrome: silver('#f4f7f8', 0.07), paint: silver('#e2e8ea', 0.34), gold: silver('#ffd98a', 0.25),
    dark: rubber('#12363a'), orange: rubber('#ff7a12', 0.38), chip: rubber('#16282c', 0.45), cell: solid({ color: '#ffffff', roughness: 0.35, clearcoat: 1 }), nav: solid({ color: '#0b6d78', roughness: 0.12, clearcoat: 1 }), bezel: solid({ color: '#041c22', roughness: 0.14, clearcoat: 1 }), led: solid({ color: '#ff7a12', roughness: 0.3, emissive: '#ff5a00', emissiveIntensity: 0.6 }),
    key: solid({ map: T.key, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03 }), pcb: solid({ map: T.pcb, roughness: 0.5, clearcoat: 0.5 }), sticker: solid({ map: T.sticker, roughness: 0.5 }), hole: new THREE.MeshBasicMaterial({ color: '#0a6a70' }), arrow: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    inside: glassy({ power: 0.4 }), lens: glassy({ cut: 'lens' }), pane: glassy({ power: 0.55 }), print: decal(T.print), inner: decal(T.inner),
  } })
  const gels = once(materialOwner, high ? 'gels' : 'gels-s', () => Object.fromEntries(['', 'lid'].map((cut) => [cut, high ? [gel({ cut })] : [tint({ cut }), glassy({ cut, power: 1.3, spec: 0.7, glow: 1 })]]))), gelOf = (cut = '') => gels[cut]

  // ── 組裝：同一個父物件、同一種材質、同一個 part 的零件最後合併成一個 mesh ──
  const group = new THREE.Group(), base = new THREE.Group(), hinge = new THREE.Group(), lid = new THREE.Group(), inside = new THREE.Group(), bins = new Map()
  hinge.position.set(0, AXIS.y, AXIS.z); lid.position.set(0, -AXIS.y, -AXIS.z); inside.rotation.x = PI; inside.position.z = UP; hinge.add(lid); lid.add(inside); base.add(hinge); group.add(base)
  base.name = 'base'; lid.name = 'lid'
  const add = (g, m, to = base, { part = to === base ? 'base' : to === lid || to === inside ? 'lid' : null, shadow = true, order = 0, ray = true } = {}) => { const id = [m.uuid, to.uuid, part, shadow, order, ray].join(); if (!bins.has(id)) bins.set(id, { m, to, part, shadow, order, ray, list: [] }); bins.get(id).list.push(g) }
  const addGel = (g, to, { cut, order = 0, ...more } = {}) => gelOf(cut).forEach((m, i) => add(i ? g.clone() : g, m, to, { order: order + i * 0.1 + (high ? 0 : 1), shadow: high && !i, ray: !i, ...more }))
  const deco = { part: null, shadow: false, ray: false }

  // ── 上蓋外面 ──
  const on = (x, y, up = 0) => new THREE.Vector3(x, y, LID.z(x, y, LT, Q) + up)
  addGel(skin(LID, LT, Q, { from: -1.0 }), lid, { cut: 'lid', order: 1 }); add(skin(LID, LT, Q, { lift: 0.004, to: -0.48, rows: 40 }), M.white, lid)
  addGel(skin(LID, 0.012, 4, { side: -1, rows: 40, cols: 24 }), lid)
  if (!low) add(skin(LID.inset(0.055), LT - 0.05, Q, { rows: 48, cols: 36 }), M.inside, lid, { ...deco, order: 2.5 }) // 塑膠內壁也會反光，看得出厚度
  { const pts = []; for (let i = 0; i <= 48; i++) { const k = Math.sin((i / 48 - 0.5) * PI) * 0.998; let x = k * 0.9; for (let t = 0; t < 12; t++) x = k * LID.w(seam(x)); pts.push(on(x, seam(x), 0.001)) } add(tube(pts, 0.011, false, 110, 6), M.steel, lid) }
  const ringAt = (k, up, m = 72) => Array.from({ length: m }, (_, i) => { const a = (i / m) * 2 * PI, c = Math.cos(a), s = Math.sin(a), e = 2 / WINDOW.n; return on(WINDOW.rx * k * Math.sign(c) * Math.abs(c) ** e, WINDOW.y + WINDOW.ry * k * Math.sign(s) * Math.abs(s) ** e, up) })
  add(tube(ringAt(1.015, 0.004), 0.026, true, 120, 10), M.chrome, lid)
  add(new THREE.ShapeGeometry(new THREE.Shape(ringAt(1.1, 0, n(56, 24)).map((v) => new THREE.Vector2(v.x, v.y))), 1).translate(0, 0, 0.255), M.paint, lid); add(at(slab(0.86, 0.6, 0.03, 0.07), 0, WINDOW.y + 0.02, 0.256), M.dark, lid)
  const near = { from: WINDOW.y - WINDOW.ry, to: WINDOW.y + WINDOW.ry, rows: 24, cols: 32 }
  add(skin(LID, LT, Q, { lift: 0.006, ...near }), M.lens, lid, { ...deco, order: 3 }); add(skin(LID, LT, Q, { lift: 0.0065, rows: 56, cols: 28 }), M.print, lid, { ...deco, order: 4 })
  { const holes = []; for (let r = 0; r < 4; r++) for (let i = 0; i < [1, 6, 12, 18][r]; i++) { const a = (i / [1, 6, 12, 18][r]) * 2 * PI, x = Math.cos(a) * r * 0.062, y = -1.1 + Math.sin(a) * r * 0.05; holes.push(at(new THREE.CircleGeometry(0.017, n(12, 6)), x, y, on(x, y).z + 0.0062)) } add(merge(holes), M.hole, lid, deco) }
  // 蓋子裡面：電路板、遮蔽罩、晶片、喇叭、螺絲柱
  const Z = 0.1; add(skin(LID.inset(0.13), 0.012, 5, { z: Z - 0.01, rows: 40, cols: 24 }), M.pcb, lid)
  const post = (x, y, z, h, to) => { add(at(rod(0.062, h), x, y, z + h / 2, PI / 2), M.cell, to); add(at(lathe([[0.046, 0], [0.046, 0.012], [0.034, 0.027], [0, 0.03]], 20), x, y, z + h, PI / 2), M.steel, to); if (!low) for (const a of [0.5, 0.5 + PI / 2]) add(at(new THREE.BoxGeometry(0.058, 0.012, 0.006), x, y, z + h + 0.029, 0, 0, a), M.chip, to) }
  for (const [x, y] of [[-0.72, 1.18], [0.72, 1.18], [-0.68, -0.02], [0.68, -0.02]]) post(x, y, Z, 0.07, lid)
  add(at(slab(0.5, 0.3, 0.09, 0.03), -0.3, -0.16, Z), M.steel, lid); add(new THREE.PlaneGeometry(0.4, 0.225).translate(-0.3, -0.16, Z + 0.0915), M.sticker, lid, { shadow: false }); add(at(slab(0.24, 0.24, 0.05, 0.012), 0.16, -0.12, Z), M.chip, lid); add(at(slab(0.15, 0.1, 0.045, 0.01), 0.42, -0.2, Z), M.chip, lid)
  add(at(lathe([[0.165, 0], [0.165, 0.03], [0.15, 0.045], [0.1, 0.055], [0.09, 0.048], [0, 0.048]]), 0.42, -0.42, Z, PI / 2), M.steel, lid)
  for (const [x, y, w, h] of [[0.36, -0.02, 0.05, 0.03], [0.44, -0.02, 0.05, 0.03], [0.05, -0.31, 0.03, 0.05], [0.12, -0.31, 0.03, 0.05], [0.19, -0.31, 0.03, 0.05], [0.7, 0.4, 0.05, 0.1], [0.7, 0.62, 0.05, 0.1], [-0.72, 0.5, 0.05, 0.16], [-0.72, 0.75, 0.05, 0.08], [0.7, 0.85, 0.05, 0.08], [-0.2, 1.26, 0.12, 0.08], [0.1, 1.26, 0.2, 0.1], [0.4, 1.24, 0.08, 0.06]]) add(at(slab(w, h, 0.05, 0.006, 0.004), x, y, Z), (x + y) % 0.2 > 0.1 ? M.gold : M.chip, lid)

  // ── 蓋子內面：上下兩段直條紋、中間平滑白、銀色弧線、靠轉軸的透明小窗 ──
  const top = 0.056, SW = 1.2, SH = 1.52, SY = -0.1
  add(skin(FACE, 0.02, 5, { z: 0.035, rows: 48, cols: 30 }), M.plate, inside)
  for (const arc of [ARC.top, ARC.low]) { const pts = []; for (let i = 0; i <= 24; i++) { const k = (i / 24 - 0.5) * 2 * 0.95; let x = k * 0.8; for (let t = 0; t < 8; t++) x = k * FACE.w(arc(x)); pts.push(new THREE.Vector3(x, arc(x), 0.035 + FACE.z(x, arc(x), 0.02, 5))) } add(tube(pts, 0.009, false, 48, 6), M.chrome, inside) }
  add(at(slab(SW + 0.17, SH + 0.2, 0.02, 0.17), 0, SY, top - 0.006), M.steel, inside); add(at(slab(SW + 0.11, SH + 0.14, 0.02, 0.14, 0.006), 0, SY, top + 0.002), M.bezel, inside)
  add(at(slab(0.52, 0.13, 0.02, 0.065), 0, 1.065, top - 0.004), M.nav, inside); for (let i = -3; i <= 3; i++) add(at(slab(0.03, 0.075 - Math.abs(i) * 0.008, 0.004, 0.015, 0.001), i * 0.058, 1.065, top + 0.0155), M.dark, inside, { shadow: false })
  add(at(slab(0.92, 0.25, 0.016, 0.125, 0.007), 0, -1.27, top - 0.004), M.chrome, inside); add(at(slab(0.86, 0.19, 0.006, 0.095, 0.002), 0, -1.27, top + 0.0105), M.bezel, inside)
  { const g = new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * 2 * PI, s = Math.sign(Math.cos(a)); return new THREE.Vector2(s * 0.325 + Math.cos(a) * 0.085, Math.sin(a) * 0.085) })), 1), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) + 0.5) * 0.9, u.getY(i) * 0.5 + 0.42); add(at(g, 0, -1.27, top + 0.0172), M.pcb, inside, { shadow: false })
    for (const [x, w] of [[-0.22, 0.1], [0.02, 0.16], [0.24, 0.08]]) add(at(slab(w, 0.075, 0.012, 0.008, 0.002), x, -1.27, top + 0.017), x > 0.2 ? M.gold : M.chip, inside, { shadow: false }); addGel(at(slab(0.88, 0.205, 0.012, 0.1, 0.005), 0, -1.27, top + 0.03), inside, { order: 1 }) }
  add(new THREE.PlaneGeometry(2, 4).translate(0, 0, top + 0.0015), M.inner, inside, { ...deco, order: 1 })
  add(at(lathe([[0.045, 0], [0.042, 0.014], [0.03, 0.022], [0, 0.026]], 20), -0.56, 1.0, top - 0.002, PI / 2), M.orange, inside); add(at(lathe([[0.045, 0], [0.042, 0.014], [0.03, 0.022], [0, 0.026]], 20), 0.56, 1.0, top - 0.002, PI / 2), M.led, inside)

  // ── 機身 ──
  addGel(skin(BASE, BT, Q, { side: -1, z: SPLIT, rows: 72, cols: 44 }), base); addGel(skin(BASE, DECK - SPLIT, 4, { z: SPLIT, rows: 60, cols: 32 }), base)
  { const m = 120, pts = Array.from({ length: m }, (_, i) => { const s = (i / m) * 4, up = s < 2, y = BASE.mid + BASE.half * Math.sin(((up ? s - 1 : 3 - s) * PI) / 2) * 0.9995; return new THREE.Vector3((up ? 1 : -1) * BASE.w(y), y, SPLIT) }); add(tube(pts, 0.012, true, 260, 6), M.paint) }
  { const g = skin(BASE.inset(0.05), BT - 0.06, 3, { side: -1, z: SPLIT - 0.03, rows: 48, cols: 30 }), f = g.clone(), i = f.index.array, v = f.attributes.normal.array; for (let t = 0; t < i.length; t += 3) [i[t + 1], i[t + 2]] = [i[t + 2], i[t + 1]]; for (let t = 0; t < v.length; t++) v[t] = -v[t]; add(g, M.tray); add(f, M.tray, base, { shadow: false }) } // 裡外兩面
  if (!low) for (let y = -1.3; y < 1.45; y += 0.115) for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.09, 0.016, 0.12).translate(s * (BASE.w(y) - 0.1), y, -0.24), M.cell)
  add(skin(BASE.inset(0.17), 0.012, 5, { z: -0.23, from: -1.36, rows: 40, cols: 24 }), M.pcb)
  { const y = -1.6, z = -0.285, bar = (r, h, x, m) => add(at(rod(r, h), x, y, z, 0, 0, PI / 2), m); bar(0.145, 0.9, 0, M.cell); bar(0.148, 0.18, 0.31, M.chip); bar(0.147, 0.03, -0.18, M.steel); bar(0.05, 0.06, 0.48, M.steel); bar(0.14, 0.03, -0.46, M.steel) } // 下巴裡的電池
  for (const [x, y] of [[-0.68, 1.3], [0.68, 1.3], [-0.62, -1.22], [0.62, -1.22]]) post(x, y, -0.22, 0.045, base)
  for (let i = -2; i <= 2; i++) add(at(new THREE.CircleGeometry(0.018, n(14, 8)), i * 0.07, -1.72 + Math.abs(i) * 0.012, DECK + 0.002), M.hole, base, deco)

  // 背面：電池蓋的弧形接縫、卡榫、塑膠底下的標籤和充電接點
  { const skinZ = (x, y) => SPLIT - BASE.z(x, y, BT, Q) - 0.001, arc = (x) => 0.62 + 0.1 * Math.cos(x * 1.9), pts = []; for (let i = 0; i <= 32; i++) { const k = Math.sin((i / 32 - 0.5) * PI) * 0.998; let x = k * 0.9; for (let t = 0; t < 12; t++) x = k * BASE.w(arc(x)); pts.push(new THREE.Vector3(x, arc(x), skinZ(x, arc(x)))) } add(tube(pts, 0.01, false, 80, 6), M.steel)
    add(at(slab(0.36, 0.12, 0.03, 0.06, 0.01), 0, 0.88, skinZ(0, 0.88) + 0.012, 0, PI, 0), M.paint); for (let i = -2; i <= 2; i++) add(at(slab(0.014, 0.07, 0.01, 0.006, 0.002), i * 0.05, 0.88, skinZ(0, 0.88) - 0.016, 0, PI, 0), M.orange)
    add(at(new THREE.PlaneGeometry(0.64, 0.36), 0, 0.02, -0.527, 0, PI, 0), M.sticker, base, { shadow: false }); for (const x of [-0.18, -0.06, 0.06, 0.18]) add(at(slab(0.07, 0.15, 0.008, 0.02, 0.002), x, -0.5, -0.522, 0, PI, 0), M.gold, base, { shadow: false }) }

  // ── 按鍵：每顆自己一個物件 ──
  const keys = {}, contacts = [], travel = 0.022
  const caps = (x, y, turn = 0) => { const o = new THREE.Group(); o.position.set(x, y, DECK - 0.004); o.rotation.z = turn; base.add(o); return o }
  const oval = (w, h, T, p = 2.3, rows = 22, cols = 24, q = 4) => skin(form({ lo: -h / 2, hi: h / 2, nLo: p, nHi: p, p, W: () => w / 2 }), T, q, { rows, cols })
  function cap(x, y, w, h, turn, id, cell = id) {
    const g = oval(w, h, 0.06), u = g.attributes.uv, p = g.attributes.position, i = KEYS.indexOf(cell), object = caps(x, y, turn)
    for (let k = 0; k < u.count; k++) u.setXY(k, ((i % 5) + 0.5 + (p.getX(k) / w) * 0.98) / 5, 1 - (Math.floor(i / 5) + 0.5 - (p.getY(k) / h) * 0.98) / 4)
    add(g, M.key, object, { part: `key:${id}` }); keys[id] = { object, travel }; contacts.push({ x, y: y - 0.012, z: DECK + 0.001, w: w * 0.92, h: h * 0.92, r: h / 2, soft: 0.07, a: 0.6 })
  }
  for (let i = 0; i < 12; i++) { const c = (i % 3) - 1, r = Math.floor(i / 3); cap(c * (0.535 - r * 0.012), 0.12 - r * 0.33 + Math.abs(c) * 0.085, 0.46, 0.265, c * 0.24, '123456789*0#'[i]) }
  cap(-0.6, 1.12, 0.36, 0.2, -0.5, 'softL', 'L'); cap(0.6, 1.12, 0.36, 0.2, 0.5, 'softR', 'R'); cap(-0.61, 0.66, 0.38, 0.24, 0.42, 'call'); cap(0.61, 0.66, 0.38, 0.24, -0.42, 'end')
  { const y = 0.88, nav = caps(0, y), ok = caps(0, y); add(oval(0.78, 0.66, 0.016, 2.4, 28, 36, 5).translate(0, y, DECK - 0.002), M.paint); add(oval(0.68, 0.56, 0.054, 2.4, 28, 36, 3.4), M.chrome, nav, { part: 'key:nav' }); add(oval(0.58, 0.46, 0.0595, 2.4, 28, 32, 3.4), M.nav, nav, { part: 'key:nav' }); add(oval(0.2, 0.2, 0.068, 2, 16, 20), M.orange, ok, { part: 'key:ok' }); contacts.push({ x: 0, y: y - 0.01, z: DECK + 0.001, w: 0.76, h: 0.64, r: 0.32, soft: 0.09, a: 0.6 })
    for (const [id, x, z] of [['up', 0, 1], ['right', 1, 0], ['down', 0, -1], ['left', -1, 0]]) { const s = new THREE.Shape([[0, 0.028], [-0.026, -0.014], [0.026, -0.014]].map(([a, b]) => new THREE.Vector2(a, b))); add(at(new THREE.ShapeGeometry(s), x * 0.21, z * 0.17, 0.0602, 0, 0, -Math.atan2(x, z)), M.arrow, nav, { ...deco }); keys[id] = { object: nav, travel: 0.008, tilt: [x, z] } }
    keys.ok = { object: ok, travel } }
  const shade = createContacts(contacts, '#003f48'); shade.renderOrder = 0.5; if (!high) shade.renderOrder = 1.3; shade.userData.part = null; base.add(shade); keep(shade.geometry); { const m = once(renderer, 'shade', () => shade.material); if (m !== shade.material) { shade.material.dispose(); shade.material = m } }

  // ── 轉軸 ──
  const R = 0.175, barrel = (len, x, m, r = R) => { const g = at(lathe([[0, -len / 2], [r - 0.02, -len / 2], [r, -len / 2 + 0.02], [r, len / 2 - 0.02], [r - 0.02, len / 2], [0, len / 2]], 40), x, AXIS.y, AXIS.z, 0, 0, PI / 2); m ? add(g, m) : addGel(g, base) }
  barrel(0.76, 0); for (const s of [-1, 1]) { barrel(0.42, s * 0.6, M.paint); barrel(0.05, s * 0.83, M.chrome, R + 0.004); for (const x of [0.46, 0.5]) barrel(0.012, s * x, M.dark, R + 0.004); barrel(0.03, s * 0.865, M.orange, 0.11) }
  add(at(coil(11, 0.105, 0.64, 0.014), 0.32, AXIS.y, AXIS.z, 0, 0, PI / 2), M.steel); add(at(rod(0.05, 0.7), 0, AXIS.y, AXIS.z, 0, 0, PI / 2), M.steel)

  // ── 天線：微微往外斜，打開時從蓋子後面露出來；拉出時底下有銀桿 ──
  const mast = new THREE.Group(), pull = new THREE.Group(); mast.position.set(-0.7, 1.6, -0.33); mast.rotation.z = 0.17; mast.add(pull); base.add(mast); pull.name = 'antenna'
  add(lathe([[0, -0.34], [0.05, -0.33], [0.11, -0.2], [0.145, -0.04], [0.15, 0.02], [0.15, 0.16], [0.135, 0.2], [0.11, 0.21], [0, 0.21]]), M.paint, mast, { part: 'antenna' })
  addGel(lathe([[0, 0.2], [0.118, 0.2], [0.1, 0.62], [0, 0.62]]), pull, { part: 'antenna' }); add(at(coil(7, 0.062, 0.38, 0.013), 0, 0.22, 0), M.steel, pull); add(lathe([[0, 0.61], [0.105, 0.61], [0.118, 0.64], [0.118, 0.75], [0.1, 0.81], [0.05, 0.835], [0, 0.84]]), M.orange, pull, { part: 'antenna' }); add(rod(0.04, 0.5).translate(0, -0.05, 0), M.chrome, pull, { part: 'antenna' })

  // ── 側鍵、吊飾孔 ──
  const side = new THREE.Group(); side.position.set(BASE.w(0.5) + 0.034, 0.5, SPLIT - 0.13); base.add(side); add(at(slab(0.12, 0.44, 0.07, 0.055, 0.016), -0.035, 0, 0, 0, PI / 2, 0), M.orange, side, { part: 'button' }); add(at(slab(0.17, 0.5, 0.012, 0.08, 0.005), BASE.w(0.5) - 0.018, 0.5, SPLIT - 0.13, 0, PI / 2, 0), M.paint)
  const hook = new THREE.Vector3(BASE.w(-1.1) + 0.045, -1.1, SPLIT - 0.13); add(new THREE.TorusGeometry(0.05, 0.016, n(8, 5), n(22, 10)).translate(hook.x - 0.01, hook.y, hook.z), M.chrome)

  // ── 合併，掛上去 ──
  let meshes = [...bins.values()].map(({ m, to, part, shadow: s, order, ray, list }) => { const o = new THREE.Mesh(keep(list.length > 1 ? merge(list) : list[0]), m); o.castShadow = o.receiveShadow = s; o.renderOrder = order; o.userData.part = part; if (!ray) o.raycast = () => {}; to.add(o); return o })
  // 螢幕材質沒有佔顯示卡的東西，故意不 dispose，著色程式才留得住
  const screen = (w, h, x, y, z, color, to, part) => { const material = new THREE.MeshBasicMaterial({ color, toneMapped: false }), mesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), material); mesh.position.set(x, y, z); mesh.userData.part = part; to.add(mesh); return { mesh, material } }
  const screens = { outer: screen(0.76, 0.5, 0, WINDOW.y + 0.02, 0.288, '#ffffff', lid, 'lid'), main: screen(SW, SW * (152 / 120), 0, SY, top + 0.024, '#ffffff', inside, 'screen') }
  const pane = new THREE.Mesh(keep(slab(SW + 0.1, SH + 0.13, 0.002, 0.13, 0.0005).translate(0, SY, top + 0.026)), M.pane); pane.renderOrder = 3; pane.raycast = () => {}; inside.add(pane)
  const mats = [...Object.values(M), ...Object.values(gels).flat()]; for (const m of mats) if (m.isMeshStandardMaterial && m.envMap !== env) m.envMap = env
  for (const t of Object.values(T)) keep(t) // 只放掉顯示卡上的那份，下次用到會自己再傳

  // ── 燈和背景 ──
  const lights = new THREE.Group(), key = new THREE.DirectionalLight('#fffaf2', 2.1), rim = new THREE.DirectionalLight('#dffbff', 1.2); key.position.set(-3.6, 5.4, 6.4); rim.position.set(5, 2, -4); key.castShadow = true; key.shadow.mapSize.setScalar(high ? 2048 : low ? 512 : 1024); key.shadow.radius = 3; key.shadow.normalBias = 0.012; Object.assign(key.shadow.camera, { left: -2.7, right: 2.7, top: 2.7, bottom: -2.7, near: 1, far: 18 }); lights.add(key, key.target, rim, rim.target); keep(key); keep(rim)
  const back = new THREE.Group(), [wall, floor] = once(renderer, 'room', () => [backdrop(), shadow()]).map((o) => { const c = o.clone(); c.onBeforeRender = o.onBeforeRender; return c }); floor.renderOrder = -5; floor.position.set(0, -2.06, -0.2); floor.raycast = () => {}; back.add(wall, floor); wall.raycast = () => {}

  const TURN = -0.5 // 打開時把棚燈轉開一點，平的按鍵面才不會整片反白
  function pose(k) {
    const t = Math.min(1, Math.max(0, k)), s = THREE.MathUtils.lerp(0.82, 0.575, Math.max(0, k)); hinge.rotation.x = -OPEN * Math.max(0, k) // 闔到底就停，不然蓋子會陷進按鍵；回彈改成整支往下頓一下
    group.scale.setScalar(s); group.position.set(0, -THREE.MathUtils.lerp(0.23, 1.42, Math.max(0, k)) * s + Math.min(0, k) * 0.9, 0); for (const m of mats) m.envMapRotation?.set(0, t * TURN, 0); floor.scale.set(THREE.MathUtils.lerp(3.4, 2.5, t), 1, THREE.MathUtils.lerp(2, 1.5, t))
  }
  pose(0)
  return {
    finish: {
      body: [M.white, M.plate, M.tray, M.cell], accent: [M.orange, M.led, M.nav],
      circuit: [M.pcb], ink: [M.print, M.inner, M.sticker],
      shell: gels[''], window: gels.lid, pad: M.nav, chrome: M.chrome, arrow: M.arrow,
    },
    group, lights, backdrop: back, pose, screens, keys, lid,
    antenna: { object: pull, travel: 0.42 }, button: { object: side, travel: 0.03, axis: new THREE.Vector3(-1, 0, 0) }, hook: { parent: base, position: hook },
    surface(x, y) { // 小螢幕、喇叭孔、接縫和邊緣不能貼
      const e = WINDOW.n, hole = Math.abs(x / (WINDOW.rx + 0.07)) ** e + Math.abs((y - WINDOW.y) / (WINDOW.ry + 0.07)) ** e; if (y < LID.a + 0.08 || y > LID.b - 0.08 || Math.abs(x) > LID.w(y) - 0.08 || hole < 1 || Math.hypot(x, y + 1.1) < 0.26) return null
      return { position: on(x, y, y < seam(x) ? 0.004 : 0), normal: normalAt(LID, x, y, LT, Q) }
    },
    update(dt, time) { M.led.emissiveIntensity = 0.25 + 1.6 * Math.max(0, Math.sin(time * 2.4)) ** 6 },
    dispose() { for (const o of trash) o.dispose(); key.shadow.map?.dispose(); trash.clear(); group.removeFromParent(); lights.removeFromParent(); back.removeFromParent() },
  }
}

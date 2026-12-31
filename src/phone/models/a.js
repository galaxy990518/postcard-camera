// 甲「銀色未來機」：收腰流線摺疊機、銀色金屬漆、冰藍透明窗
// 座標：闔起來時正面朝 +Z，轉軸在上緣；上片 z>0、下片 z<0。介面照 docs/分工/第九輪_三支都做.md
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { puff } from '../../camera/y2k.js'
import { lathe, setDetail } from '../../camera/geo.js'
import { lacquer, gel, metal, matte, glass } from '../../y2k/materials.js'
import { YA, YB, HY, HR, detail, clamp, cap, half, rise, surf, bulge, baseZ, lidZ, patch, inner, canvas, onBody, board, prints, outerLcd, innerLcd, studio, backdrop } from './a-kit.js'

const DETAIL = { high: 1, mid: 0.66, low: 0.45 }
const LO = (s) => -0.16 + 0.27 * s * s, HI = (s) => 1.25 - 0.14 * s * s, G = 0.012, U = 0.8 // 透明窗的上下弧線
const LCD = { x: 0, y: 0.38, w: 0.59, h: 0.45 }, MAIN = { y: 0.01, w: 1.02, h: 1.292 }, LENS = { x: 0.3, y: 0.92 }
const none = () => {}

export function createModel({ renderer, quality = 'high' }) {
  const q = DETAIL[quality] ?? 1, low = quality === 'low'
  detail.k = q; setDetail(q)
  const n = (v, min) => Math.max(min, Math.round(v * q))
  const targets = [studio(renderer), studio(renderer, true)], [env, env2] = targets.map((t) => t.texture)
  const textures = [], tex = (t) => (textures.push(t), t)
  const use = (m, k = 1, e = env) => { m.envMap = e; m.envMapIntensity = k; return m }
  const paint = (top, bottom) => { const m = lacquer(top, bottom, '#a8d8ff', { flake: 0.5, grain: 165 }); m.metalness = 0.88; m.roughness = 0.27; m.iridescence = 0; m.clearcoatRoughness = 0.04; return use(m, 1.35) }
  // 打開後看到的兩面：亮銀，上亮下稍暗
  const bright = (top, bottom, rough) => { const m = lacquer(top, bottom, '#cfe8ff', { flake: 0.4, grain: 165, span: 1.6 }); m.metalness = 0.85; m.roughness = rough; m.iridescence = 0; m.clearcoatRoughness = 0.05; return use(m, 0.98, env2) }
  const M = {
    silver: paint('#fbfcff', '#dfe4ee'), gun: paint('#8296b8', '#465674'),
    rim: bright('#ffffff', '#b4c0d8', 0.18), satin: bright('#f6f8ff', '#a9b6d0', 0.3), plate: bright('#ffffff', '#c3cde2', 0.12),
    ice: use(gel('#12bdf2', { alpha: 0.3, deep: 0.45, glow: 0.75 }), 1.1), tip: use(gel('#12bdf2', { alpha: 0.65, glow: 0.8 })),
    chrome: use(metal('#eef3ff', 0.06), 1.15), rubber: use(matte('#27344d'), 0.4),
    black: use(new THREE.MeshPhysicalMaterial({ color: '#050a16', roughness: 0.1, clearcoat: 1 })),
    groove: use(new THREE.MeshStandardMaterial({ color: '#53637f', metalness: 0.8, roughness: 0.35 })),
    lens: use(new THREE.MeshPhysicalMaterial({ color: '#101c66', roughness: 0.03, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.9, emissive: '#0a1460', emissiveIntensity: 0.4 }), 1.2),
    board: use(new THREE.MeshStandardMaterial({ map: tex(board()), roughness: 0.45, metalness: 0.3, emissive: '#2aa8e0', emissiveIntensity: 0.22 }), 0.5),
    print: new THREE.MeshBasicMaterial({ map: tex(prints()), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    outer: new THREE.MeshBasicMaterial({ map: tex(outerLcd()), toneMapped: false }), main: new THREE.MeshBasicMaterial({ map: tex(innerLcd()), toneMapped: false }),
    glow: new THREE.MeshBasicMaterial({ color: '#19d4ff', toneMapped: false }), led: new THREE.MeshBasicMaterial({ color: '#19d4ff', toneMapped: false }), amber: new THREE.MeshBasicMaterial({ color: '#ff9a1e', toneMapped: false }),
  }

  const group = new THREE.Group(), body = new THREE.Group(); group.add(body)
  const base = new THREE.Group(), hinge = new THREE.Group(), lid = new THREE.Group()
  body.add(base, hinge); hinge.position.y = HY; hinge.add(lid); lid.position.y = -HY
  // part：點得到的零件名稱；false 表示射線直接穿過（透明殼、印字）
  const mesh = (g, m, parent, part = null, { shadow = true, order = 0 } = {}) => {
    const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = shadow; o.renderOrder = order; o.userData.part = part
    if (part === false) { o.raycast = none; o.userData.part = null }
    parent.add(o); return o
  }
  const tube = (pts, r, m, parent, part = null, closed = false) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), closed, 'catmullrom', 0.1), n(pts.length * 2.2, 20), r, n(6, 4), closed), m, parent, part, { shadow: false })
  const rect = (w, h, r, d, bevel = 0.012) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: n(3, 1), curveSegments: n(7, 3) }) }
  const disc = (r) => new THREE.CircleGeometry(r, n(14, 8))
  const torus = (R, r, around = 40) => new THREE.TorusGeometry(R, r, n(7, 4), n(around, 16))
  const ball = (r, w = 20) => new THREE.SphereGeometry(r, n(w, 8), n(w * 0.6, 5))
  const turned = (corners, seg = 40) => lathe(corners, n(seg, 14))
  const screw = (x, y, z, parent, r = 0.05) => {
    mesh(new THREE.CylinderGeometry(r, r * 1.15, 0.05, n(18, 8)).rotateX(Math.PI / 2).translate(x, y, z - 0.025), M.chrome, parent)
    for (const a of [0.5, 0.5 + Math.PI / 2]) mesh(new THREE.BoxGeometry(r * 1.3, r * 0.24, 0.008).rotateZ(a).translate(x, y, z + 0.002), M.black, parent, null, { shadow: false })
  }
  const pill = (x, y, z, w, m, parent, turn = 0) => mesh(new THREE.CapsuleGeometry(0.032, w, n(4, 2), n(14, 8)).rotateZ(Math.PI / 2 + turn).scale(1, 1, 0.55).translate(x, y, z), m, parent, null, { shadow: false })

  // ══ 上片外側：三塊銀色＋一塊冰藍透明窗 ══
  const inWindow = (s, y) => Math.abs(s) < U && y > LO(s) && y < HI(s)
  mesh(patch({ z: (s, y) => (inWindow(s, y) ? 0.66 : 0.9), shrink: 0.985, wall: true, nx: 48, ny: 56 }), M.board, lid, 'lid')
  mesh(patch({ hi: (s) => LO(s) - G, wall: true }), M.silver, lid, 'lid')
  mesh(patch({ lo: (s) => HI(s) + G, wall: true, ny: 24 }), M.silver, lid, 'lid')
  for (const [u0, u1] of [[-1, -U - 0.012], [U + 0.012, 1]]) mesh(patch({ u0, u1, lo: LO, hi: HI, wall: true, nx: 8 }), M.gun, lid, 'lid')
  const pane = (z, m, order) => mesh(patch({ u0: -U, u1: U, lo: (s) => LO(s) + G, hi: (s) => HI(s) - G, z, nx: 32, ny: 32 }), m, lid, false, { shadow: false, order })
  pane(1.012, M.ice, 2)
  const sheen = tex(canvas(512, 512, (g) => { const a = g.createLinearGradient(0, 512, 512, 0); for (const [p, o] of [[0, 0], [0.5, 0], [0.56, 0.5], [0.63, 0.04], [0.68, 0.28], [0.7, 0], [1, 0.12]]) a.addColorStop(p, `rgba(215,245,255,${o})`); g.fillStyle = a; g.fillRect(0, 0, 512, 512) }))
  sheen.repeat.set(1.25, 2.2); sheen.offset.set(-0.12, -0.75)
  M.sheen = new THREE.MeshBasicMaterial({ map: sheen, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
  pane(1.022, M.sheen, 4)
  if (!low) { M.glass = use(glass(1), 1.5); pane(1.026, M.glass, 3) }
  const at = (s, y, up = 0.008) => new THREE.Vector3(s * half(y), y, rise(s, y) + up)
  const edge = []
  for (let i = 0; i <= 30; i++) edge.push(at(-U + i / 30 * 2 * U, LO(-U + i / 30 * 2 * U)))
  for (let i = 1; i < 16; i++) edge.push(at(U, LO(U) + (HI(U) - LO(U)) * i / 16))
  for (let i = 0; i <= 30; i++) edge.push(at(U - i / 30 * 2 * U, HI(U - i / 30 * 2 * U)))
  for (let i = 1; i < 16; i++) edge.push(at(-U, HI(-U) + (LO(-U) - HI(-U)) * i / 16))
  tube(edge, 0.017, M.chrome, lid, 'lid', true)

  // 外螢幕模組、鏡頭、螺絲柱、燈
  mesh(rect(0.76, 0.6, 0.1, 0.06).translate(0, LCD.y, 0.335), M.gun, lid, 'screen')
  mesh(rect(0.68, 0.52, 0.06, 0.012, 0.006).translate(0, LCD.y, 0.392), M.black, lid, 'screen')
  const outer = mesh(new THREE.PlaneGeometry(LCD.w, LCD.h).translate(0, LCD.y, 0.413), M.outer, lid, 'screen', { shadow: false })
  {
    const { x, y } = LENS, z = surf(x, y) + 0.012
    mesh(turned([[0.17, -0.12], [0.17, 0.02, 0.025], [0.12, 0.05, 0.01], [0.108, 0.02]]).translate(x, y, z), M.chrome, lid, 'lid')
    mesh(turned([[0.11, -0.04], [0.11, 0.03, 0.006], [0.072, 0.02, 0.006], [0.066, 0]], 32).translate(x, y, z), M.black, lid, 'lid')
    mesh(ball(0.068).scale(1, 1, 0.4).translate(x, y, z + 0.002), M.lens, lid, 'lid')
    mesh(ball(0.014, 10).translate(x - 0.028, y + 0.028, z + 0.03), M.chrome, lid)
  }
  for (const [x, y] of [[-0.46, 0.92], [-0.52, 0.12], [0.52, 0.12]]) screw(x, y, surf(x, y) - 0.045, lid)
  pill(-0.24, 0.94, surf(-0.24, 0.94) - 0.02, 0.1, M.led, lid); pill(-0.04, 0.94, surf(-0.04, 0.94) - 0.02, 0.04, M.amber, lid)
  // 下半銀面：喇叭孔、分件線、印字
  for (const [num, r, span] of [[3, 0.07, 1.1], [5, 0.14, 1.5], [7, 0.21, 1.6]]) for (let i = 0; i < num; i++) { const a = Math.PI / 2 + (i / (num - 1) - 0.5) * span, x = Math.cos(a) * r, y = -0.79 + Math.sin(a) * r; mesh(disc(0.018).translate(x, y, surf(x, y) + 0.004), M.black, lid, 'lid', { shadow: false }) }
  const arc = (f) => tube(Array.from({ length: 25 }, (_, i) => { const s = -0.97 + 1.94 * i / 24; return at(s, f(s), 0.002) }), 0.009, M.gun, lid)
  arc((s) => -0.98 + 0.19 * s * s)
  mesh(patch({ lo: () => YA + 0.02, hi: (s) => LO(s) - G * 2, z: 1.004, shrink: 1.002, nx: 32, ny: 28 }), M.print, lid, false, { shadow: false })
  mesh(patch({ lo: (s) => HI(s) + G * 2, hi: () => YB - 0.03, z: 1.006, nx: 32, ny: 12 }), M.print, lid, false, { shadow: false })

  // ══ 上片內側 ══
  mesh(inner(-1, 0.004, 0), M.rim, lid, 'lid')
  mesh(inner(-1, 0.085, 0.004, YA + 0.08, YB - 0.1, 0.45), M.satin, lid, 'lid')
  const smile = (y, bend, w, Z, up) => Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1, x = t * w, yy = y + bend * t * t; return [x, yy, Z(x, yy) + up] })
  tube(smile(0.83, -0.1, 0.62, lidZ, -0.008), 0.014, M.chrome, lid); tube(smile(-0.8, 0.09, 0.64, lidZ, -0.008), 0.014, M.chrome, lid)
  // 聽筒區是另一塊拋得比較亮的銀片，下緣一道淺溝
  const lidPlate = (ya, yb, inset, lift, m) => mesh(inner(-1, inset, lift, ya, yb, 0.3), m, lid, 'lid')
  lidPlate(YA + 0.1, -0.84, 0.13, 0.008, M.plate); lidPlate(0.9, YB - 0.14, 0.13, 0.008, M.plate)
  tube(smile(-0.84, 0.05, 0.56, lidZ, -0.01), 0.006, M.groove, lid); tube(smile(0.9, -0.05, 0.56, lidZ, -0.01), 0.006, M.groove, lid)
  for (const d of [-1, 1]) {
    const side = (inset, up) => Array.from({ length: 18 }, (_, i) => { const y = -0.6 + i / 17 * 1.25, x = d * (half(y) - inset); return [x, y, lidZ(x, y) - up] })
    tube(side(0.11, 0.006), 0.028, M.tip, lid); tube(side(0.165, 0.008), 0.005, M.groove, lid)
  }
  mesh(rect(1.19, 1.48, 0.16, 0.115).rotateX(Math.PI).translate(0, MAIN.y, 0.02), M.chrome, lid, 'screen')
  mesh(rect(1.14, 1.43, 0.14, 0.012).rotateX(Math.PI).translate(0, MAIN.y, -0.097), M.black, lid, 'screen')
  const flip = (w, h, x, y, z) => new THREE.PlaneGeometry(w, h).rotateX(Math.PI).translate(x, y, z)
  const main = mesh(flip(MAIN.w, MAIN.h, 0, MAIN.y, -0.125), M.main, lid, 'screen', { shadow: false })
  const on = (g, x, y, up) => g.translate(x, y, lidZ(x, y) - up)
  for (let i = -3; i <= 3; i++) mesh(on(disc(0.022).rotateX(Math.PI), i * 0.066, -1.07 - Math.cos(i * 0.5) * 0.05, 0.014), M.black, lid, 'lid', { shadow: false })
  mesh(on(torus(0.066, 0.017, 32), 0, -0.92, 0.018), M.chrome, lid)
  mesh(on(ball(0.043).scale(1, 1, 0.5), 0, -0.92, 0.018), M.lens, lid)
  pill(-0.38, -0.91, lidZ(-0.38, -0.91) - 0.016, 0.08, M.led, lid, 0.5); pill(0.38, -0.91, lidZ(0.38, -0.91) - 0.016, 0.08, M.gun, lid, -0.5)
  // 內面的細印刷：一張貼圖，貼在跟著弧度走的薄片上
  const fine = (draw) => tex(onBody((g, X, Y) => {
    const ink = '#2a4670'; g.strokeStyle = g.fillStyle = ink; g.lineCap = 'round'
    draw({
      line: (x1, y1, x2, y2, w = 2) => { g.lineWidth = w; g.beginPath(); g.moveTo(X(x1), Y(y1)); g.lineTo(X(x2), Y(y2)); g.stroke() },
      ring: (x, y, r, w = 2, a = 0, b = 7) => { g.lineWidth = w; g.beginPath(); g.arc(X(x), Y(y), r * 500, a, b); g.stroke() },
      word: (t, x, y, size, space = 3) => { g.font = `bold ${size}px 'DejaVu Sans', sans-serif`; g.letterSpacing = space + 'px'; g.textAlign = 'center'; g.fillText(t, X(x), Y(y)) },
    })
  }))
  // 內面薄片的 UV 改成機身座標，才對得上 onBody 的畫布
  const onInk = (g) => { const P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (P.getX(i) + 1) / 2, (P.getY(i) + 1.9) / 3.6); return g }
  // 上片裡面的字要上下翻（蓋子打開後才是正的）
  const lidInk = fine(({ line, ring, word }) => { for (const d of [-1, 1]) { for (let i = 0; i < 5; i++) line(d * 0.2 + d * i * 0.035, -0.905, d * 0.215 + d * i * 0.035, -0.945, 4); ring(d * 0.5, -1.0, 0.022); line(d * 0.5 - 0.035, -1.0, d * 0.5 + 0.035, -1.0) } })
  // 螢幕和轉軸之間：一條嵌進去的冰藍飾條、兩組刻線、一行小字
  const stripe = (y, w, r, m, up) => tube(smile(y, -0.03, w, lidZ, -up), r, m, lid)
  stripe(1.19, 0.36, 0.02, M.tip, 0.012); stripe(1.155, 0.42, 0.005, M.groove, 0.016); stripe(1.228, 0.42, 0.005, M.groove, 0.016)
  M.lidInk = new THREE.MeshBasicMaterial({ map: lidInk, transparent: true, depthWrite: false, toneMapped: false })
  mesh(onInk(inner(-1, 0.1, 0.012, YA + 0.1, -0.85, 0.3)), M.lidInk, lid, false, { shadow: false })
  const hingeInk = fine(({ line, ring, word }) => {
    word('COLOR  MOBILE  DISPLAY', 0, 1.29, 22, 3)
    for (const d of [-1, 1]) { for (let i = 0; i < 6; i++) line(d * (0.46 + i * 0.028), 1.14, d * (0.46 + i * 0.028), 1.23 - i * 0.008, 4); ring(d * 0.5, 1.33, 0.024); ring(d * 0.5, 1.33, 0.008, 4) }
  })
  // 蓋子打開後上下顛倒，這張圖在貼圖裡先翻一次
  const cvs = hingeInk.image, turned2 = document.createElement('canvas'); turned2.width = cvs.width; turned2.height = cvs.height
  const g2 = turned2.getContext('2d'), Yc = (y) => cvs.height - (y + 1.9) / 3.6 * cvs.height, mid = Yc(1.29) - 8
  g2.drawImage(cvs, 0, 0); g2.clearRect(0, mid - 26, cvs.width, 52); g2.save(); g2.translate(0, mid); g2.scale(1, -1); g2.drawImage(cvs, 0, mid - 26, cvs.width, 52, 0, -26, cvs.width, 52); g2.restore(); hingeInk.image = turned2
  M.hingeInk = new THREE.MeshBasicMaterial({ map: hingeInk, transparent: true, depthWrite: false, toneMapped: false })
  mesh(onInk(inner(-1, 0.1, 0.014, 1.1, YB - 0.14, 0.3)), M.hingeInk, lid, false, { shadow: false })
  const brand = tex(canvas(512, 96, (g) => { g.fillStyle = g.strokeStyle = '#2a4670'; g.lineWidth = 3; g.font = "bold 40px 'DejaVu Sans'"; g.textAlign = 'center'; g.letterSpacing = '10px'; g.fillText('DIGITAL LINK', 256, 60); for (const x of [30, 482]) { g.beginPath(); g.arc(x, 46, 20, 0, 7); g.stroke(); g.beginPath(); g.arc(x, 46, 6, 0, 7); g.fill() } }))
  M.brand = new THREE.MeshBasicMaterial({ map: brand, transparent: true, depthWrite: false, toneMapped: false })
  mesh(flip(0.74, 0.14, 0, 1.02, lidZ(0, 1.02) - 0.024), M.brand, lid, false, { shadow: false })

  // ══ 下片 ══
  mesh(patch({ flip: true, wall: true, hi: () => 0.68 }), M.silver, base, 'base')
  mesh(patch({ flip: true, wall: true, lo: () => 0.69, ny: 24 }), M.gun, base, 'base')
  mesh(patch({ flip: true, z: 0.9, shrink: 0.985, wall: true, nx: 24, ny: 28 }), M.black, base, 'base')
  mesh(inner(1, 0.004, 0), M.rim, base, 'base')
  mesh(inner(1, 0.085, 0.004, YA + 0.1, YB - 0.1, 0.45), M.satin, base, 'base')
  // 麥克風那一段是另一塊亮銀片
  mesh(inner(1, 0.13, 0.008, YA + 0.12, -0.95, 0.3), M.plate, base, 'base')
  const sweep = (y, bend, w, r, m, up) => tube(smile(y, bend, w, baseZ, up), r, m, base)
  sweep(0.56, 0.1, 0.62, 0.012, M.chrome, 0.006); sweep(-0.93, 0.1, 0.62, 0.012, M.chrome, 0.01); sweep(1.36, -0.05, 0.5, 0.006, M.groove, 0.009)
  for (const d of [-1, 1]) tube(Array.from({ length: 22 }, (_, i) => { const y = -0.86 + i / 21 * 2.1, x = d * (half(y) - 0.13); return [x, y, baseZ(x, y) + 0.009] }), 0.005, M.groove, base)
  const baseInk = fine(({ line, ring, word }) => { word('MIC', 0, -1.17, 20, 4); for (const d of [-1, 1]) { line(d * 0.14, -1.07, d * 0.26, -1.07); ring(d * 0.3, -1.07, 0.018); for (let i = 0; i < 4; i++) line(d * 0.3, 1.28 - i * 0.035, d * 0.22, 1.28 - i * 0.035) } word('VX-2', 0, 1.285, 24, 4) })
  M.baseInk = new THREE.MeshBasicMaterial({ map: baseInk, transparent: true, depthWrite: false, toneMapped: false })
  mesh(onInk(inner(1, 0.09, 0.014)), M.baseInk, base, false, { shadow: false })
  for (const x of [-0.07, 0, 0.07]) mesh(disc(0.018).translate(x, -1.07, baseZ(x, -1.07) + 0.012), M.black, base, 'base', { shadow: false })
  for (const x of [-0.42, 0.42]) screw(x, -1.04, baseZ(x, -1.04) + 0.014, base, 0.038)

  // ══ 按鍵 ══ 每顆：座（貼著鼓面、背光圈留在上面）＋會按下去的 object
  const keys = {}
  const oval = (w, h, pinch = 0) => Array.from({ length: n(40, 20) }, (_, i) => { const t = i / n(40, 20) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [w / 2 * c, h / 2 * s * (1 - pinch * c)] })
  const names = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#', 'SEND', 'END', '—']
  const subs = ['.@', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '♪', '+', '⇧']
  const atlas = tex(canvas(1024, 512, (g) => names.forEach((main, i) => {
    g.save(); g.translate((i % 4) * 256, Math.floor(i / 4) * 128); g.textAlign = 'center'; g.textBaseline = 'middle'
    const sub = subs[i]; g.fillStyle = main === 'SEND' || main === 'END' ? '#ffffff' : '#06265c'
    g.font = `bold ${sub ? 76 : 60}px 'DejaVu Sans'`; g.fillText(main, sub ? 92 : 128, 68); if (sub) { g.font = "bold 34px 'DejaVu Sans'"; g.fillText(sub, 182, 76) }
    g.restore()
  })))
  M.label = new THREE.MeshBasicMaterial({ map: atlas, transparent: true, depthWrite: false, toneMapped: false })
  const label = (main, w, z) => { const i = names.indexOf(main), g = new THREE.PlaneGeometry(w, w / 2), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (i % 4 + uv.getX(k)) / 4, 1 - (Math.floor(i / 4) + 1 - uv.getY(k)) / 4); return g.translate(0, 0, z) }
  const seat = (x, y, turn = 0) => {
    const g = new THREE.Group(), e = 0.02, nor = new THREE.Vector3((baseZ(x - e, y) - baseZ(x + e, y)) / (2 * e), (baseZ(x, y - e) - baseZ(x, y + e)) / (2 * e), 1).normalize()
    g.position.set(x, y, baseZ(x, y) + 0.002); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nor); g.rotateZ(turn); base.add(g)
    const top = new THREE.Group(); g.add(top); return [g, top]
  }
  // 背光圈不動，最後併成一塊
  const rings = []
  const ringAt = (seatGroup, geo) => { seatGroup.updateMatrix(); rings.push(geo.applyMatrix4(seatGroup.matrix)) }
  const key = (name, x, y, w, h, turn, main, { pinch = 0, mat = M.silver } = {}) => {
    const [s, top] = seat(x, y, turn)
    ringAt(s, puff(oval(w + 0.05, h + 0.05, pinch), 0.016, 0.2, n(3, 2)))
    mesh(puff(oval(w, h, pinch), 0.075, 0.2, n(5, 3)).translate(0, 0, 0.006), mat, top, 'key:' + name)
    mesh(label(main, w * 0.84, 0.086), M.label, top, 'key:' + name, { shadow: false })
    keys[name] = { object: top, travel: 0.032 }
  }
  const DY = 0.97, [padSeat, pad] = seat(0, DY)
  mesh(torus(0.31, 0.022, 56).scale(1.12, 1, 1).translate(0, DY * 0, 0.014).applyMatrix4((padSeat.updateMatrix(), padSeat.matrix)), M.chrome, base, 'base', { shadow: false })
  mesh(puff(oval(0.64, 0.57), 0.065, 0.15, n(6, 3)), M.silver, pad, 'key:nav')
  mesh(torus(0.12, 0.014, 32).translate(0, 0, 0.064), M.glow, pad, 'key:nav', { shadow: false })
  for (const [dx, dy, a] of [[0, 1, 0], [1, 0, -1], [0, -1, 2], [-1, 0, 1]]) mesh(new THREE.ConeGeometry(0.03, 0.037, 3).rotateX(Math.PI / 2).rotateZ(Math.PI + a * Math.PI / 2).translate(dx * 0.22, dy * 0.195, 0.06), M.black, pad, 'key:nav', { shadow: false })
  for (const [name, tilt] of [['up', [0, 1]], ['right', [1, 0]], ['down', [0, -1]], ['left', [-1, 0]]]) keys[name] = { object: pad, travel: 0.02, tilt }
  const okTop = new THREE.Group(); pad.add(okTop)
  mesh(puff(oval(0.22, 0.22), 0.058, 0.2, n(5, 3)).translate(0, 0, 0.052), M.tip, okTop, 'key:ok')
  keys.ok = { object: okTop, travel: 0.03 }
  for (const d of [-1, 1]) {
    key(d < 0 ? 'softL' : 'softR', d * 0.55, 1.2, 0.31, 0.19, d * -0.45, '—', { pinch: d * 0.35 })
    key(d < 0 ? 'call' : 'end', d * 0.54, 0.76, 0.33, 0.22, d * 0.4, d < 0 ? 'SEND' : 'END', { pinch: d * 0.35, mat: M.tip })
  }
  names.slice(0, 12).forEach((main, i) => {
    const col = i % 3 - 1, row = Math.floor(i / 3)
    key(main, col * 0.43, 0.38 - row * 0.345 + Math.abs(col) * 0.085, 0.38, 0.255, col * 0.3, main)
  })
  for (const g of rings) mesh(g, M.glow, base, false, { shadow: false })

  // ══ 轉軸：中間是上片的筒，兩端是下片往上包住它的耳朵 ══
  const roll = (x, len, r, m, parent, y = HY, bevel = 0.022, part = null) => mesh(turned([[r - bevel - 0.01, -len / 2], [r, -len / 2, bevel], [r, len / 2, bevel], [r - bevel - 0.01, len / 2]], 48).rotateY(Math.PI / 2).translate(x, y, 0), m, parent, part)
  roll(0, 0.76, 0.2, M.gun, hinge, 0, 0.022, 'lid'); for (const x of [-0.23, 0.23]) roll(x, 0.03, 0.212, M.chrome, hinge, 0, 0.008); roll(0, 0.3, 0.208, M.silver, hinge, 0, 0.02, 'lid')
  const R = 0.285, B = 0.07
  for (const d of [-1, 1]) {
    const e = new THREE.Shape(); e.moveTo(-(R - B), 1.42); e.lineTo(-(R - B), HY); e.absarc(0, HY, R - B, Math.PI, 0, true); e.lineTo(R - B, 1.42)
    mesh(new THREE.ExtrudeGeometry(e, { depth: 0.225, bevelEnabled: true, bevelSize: B, bevelThickness: B, bevelSegments: n(6, 2), curveSegments: n(20, 8) }).translate(0, 0, -0.1125).rotateY(Math.PI / 2).translate(d * 0.572, 0, 0), M.silver, base, 'base')
    roll(d * 0.757, 0.02, 0.15, M.chrome, base, HY, 0.006)
    const before = base.children.length; screw(0, 0, 0, base, 0.058); for (const o of base.children.slice(before)) o.geometry.rotateY(d * Math.PI / 2).translate(d * 0.79, HY, 0)
  }

  // ══ 天線：掛在右耳外側，打開時自己多伸出一截才看得到 ══
  const AX = 0.87, AZ = -0.12, mount = new THREE.Group(), antenna = new THREE.Group(); base.add(mount); mount.add(antenna)
  const cyl = (r1, r2, h, m, y, parent) => mesh(new THREE.CylinderGeometry(r2, r1, h, n(24, 10)).translate(AX, y + h / 2, AZ), m, parent, 'antenna')
  cyl(0.1, 0.132, 0.06, M.chrome, 1.38, base); cyl(0.135, 0.135, 0.46, M.silver, 1.44, base); cyl(0.142, 0.142, 0.05, M.chrome, 1.88, base)
  mesh(new THREE.BoxGeometry(0.16, 0.3, 0.14).translate(0.77, 1.55, AZ), M.silver, base, 'base')
  cyl(0.055, 0.055, 0.9, M.chrome, 1.1, antenna)
  cyl(0.128, 0.112, 0.42, M.rubber, 1.93, antenna); cyl(0.116, 0.116, 0.045, M.chrome, 2.35, antenna); cyl(0.112, 0.104, 0.1, M.tip, 2.395, antenna)
  mesh(new THREE.SphereGeometry(0.104, n(20, 10), n(10, 5), 0, Math.PI * 2, 0, Math.PI / 2).translate(AX, 2.495, AZ), M.tip, antenna, 'antenna')

  // ══ 側鍵（上片右側）、吊飾環（下片左側）══
  const button = new THREE.Group(); lid.add(button)
  const BY = 0.55, bx = half(BY) - 0.005
  mesh(new THREE.CapsuleGeometry(0.05, 0.24, n(4, 2), n(16, 8)).scale(0.8, 1, 1.3).translate(bx, BY, 0.13), M.tip, button, 'button')
  mesh(new THREE.CapsuleGeometry(0.02, 0.13, n(3, 2), n(10, 6)).translate(bx + 0.04, BY, 0.13), M.chrome, button, 'button', { shadow: false })
  const HOOK = new THREE.Vector3(-half(1.22) - 0.05, 1.22, -0.2)
  mesh(torus(0.065, 0.018, 24).rotateX(Math.PI / 2).translate(HOOK.x + 0.01, HOOK.y, HOOK.z), M.chrome, base, 'base')

  // ══ 同一組、同材質的靜態零件併成一塊 ══
  const groups = []; body.traverse((o) => { if (o.isGroup) groups.push(o) })
  for (const g of groups) {
    const bins = new Map()
    for (const o of g.children) if (o.isMesh && o !== main && o !== outer) {
      const id = [o.material.uuid, o.userData.part, o.renderOrder, o.castShadow, o.raycast === none].join('|')
      if (!bins.has(id)) bins.set(id, []); bins.get(id).push(o)
    }
    for (const list of bins.values()) {
      if (list.length < 2) continue
      const parts = list.map((o) => { const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(src.attributes)) if (!['position', 'normal', 'uv'].includes(k)) src.deleteAttribute(k); if (!src.attributes.uv) src.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(src.attributes.position.count * 2), 2)); return src })
      // 併完再把重複的頂點收回索引，省記憶體
      const merged = mergeGeometries(parts); parts.forEach((p) => p.dispose())
      const keep = list[0]; keep.geometry.dispose(); keep.geometry = merged
      for (const o of list.slice(1)) { o.geometry.dispose(); g.remove(o) }
    }
  }
  setDetail(1); detail.k = 1

  // ══ 燈和背景 ══
  const lights = new THREE.Group()
  const sun = new THREE.DirectionalLight('#ffffff', 1.3); sun.position.set(-4, 6, 7); sun.castShadow = true; const map = { high: 2048, mid: 1024, low: 512 }[quality] ?? 2048; sun.shadow.mapSize.set(map, map); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.015; Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 })
  const rim = new THREE.DirectionalLight('#9fdcff', 1.4); rim.position.set(6, 2, -3)
  lights.add(sun, rim, new THREE.HemisphereLight('#dbeaff', '#2a4a90', 0.35))
  const back = backdrop()

  function pose(k) {
    const c = clamp(k, 0, 1), L = THREE.MathUtils.lerp, size = L(1.02, 0.66, c)
    // 闔上的回彈只給很小的角度，不然上片會壓進鍵盤
    hinge.rotation.x = -THREE.MathUtils.degToRad(k < 0 ? 12 * k : 160 * k)
    body.rotation.x = -0.17 * c
    body.scale.setScalar(size); body.position.set(L(-0.06, 0, c), L(-0.54, -(HY - 0.06) * 0.66, c), 0)
    mount.position.y = 0.34 * c
  }
  pose(0)

  // 外蓋表面：貼水鑽用。螢幕、鏡頭、轉軸和超出機身的地方回 null
  function surface(x, y) {
    if (y < YA + 0.08 || y > 1.36) return null
    const w = half(y), s = x / w
    if (Math.abs(x) > w - 0.06) return null
    if (Math.abs(x - LCD.x) < 0.42 && Math.abs(y - LCD.y) < 0.34) return null
    if (Math.hypot(x - LENS.x, y - LENS.y) < 0.21) return null
    const height = (px, py) => rise(px / half(py), py) * (Math.abs(px / half(py)) < U && py > LO(px / half(py)) && py < HI(px / half(py)) ? 1.026 : 1)
    const e = 0.008, z = height(x, y)
    const normal = new THREE.Vector3(-(rise((x + e) / half(y), y) - rise((x - e) / half(y), y)) / (2 * e), -(rise(x / half(y + e), y + e) - rise(x / half(y - e), y - e)) / (2 * e), 1).normalize()
    return { position: new THREE.Vector3(x, y, z), normal }
  }

  return {
    finish: {
      body: [M.silver, M.rim, M.satin, M.plate], edge: [M.gun, M.groove],
      accent: [M.ice, M.tip, M.glow, M.led, M.sheen], circuit: [M.board],
      ink: [M.print, M.brand, M.lidInk, M.hingeInk, M.baseInk], label: [M.label],
      pad: M.silver, chrome: M.chrome, arrow: M.black,
    },
    group, lights, backdrop: back, pose, keys, lid, surface,
    screens: { main: { mesh: main, material: M.main }, outer: { mesh: outer, material: M.outer } },
    antenna: { object: antenna, travel: 0.42 },
    button: { object: button, travel: 0.03, axis: new THREE.Vector3(-1, 0, 0) },
    hook: { parent: base, position: HOOK },
    update(dt, time = 0) { const w = 0.5 + 0.5 * Math.sin(time * 2.4); M.led.color.set('#19d4ff').multiplyScalar(0.45 + 0.55 * w * w) },
    dispose() {
      for (const root of [group, back, lights]) root.traverse((o) => { o.geometry?.dispose(); o.shadow?.map?.dispose() })
      Object.values(M).forEach((m) => m.dispose()); textures.forEach((t) => t.dispose()); back.material.map.dispose(); back.material.dispose(); targets.forEach((t) => t.dispose()); sun.dispose(); rim.dispose()
    },
  }
}

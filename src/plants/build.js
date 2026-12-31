// 依 layouts.js 把莖、花、果、葉建成物件；怎麼動在 springs.js
import * as THREE from 'three'
import * as S from './species.js'
import * as X from './textures.js'
import * as M from './materials.js'
import * as Y from './candy.js'
import { gelMat, filmMat } from './gel.js'
import { rng, mix, smooth, merge, gridIndex, pack, col, V } from './util.js'

// hero 畫面座標 → 植物群組座標（鏡頭口為原點）。數字和 app.js 的鏡頭、hero 姿勢一致
const RIG = new THREE.Matrix4().compose(V(-0.2, -0.2, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.27, -0.42, -0.12)), V(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(0.2, -0.04, 0.7))
const INV = RIG.clone().invert(), EYE = 9, HALF = Math.tan(14 * Math.PI / 180)
// 示意圖的鏡頭比現在的構圖偏右 38px，所以 836 → 874
const fromHero = ([px, py, z]) => { const k = (EYE - z) * HALF * (2 / 941); return V((px - 874) * k, (470.5 - py) * k, z).applyMatrix4(INV) }
const dirHero = (d) => V(...d).transformDirection(INV)

// ── 材質（每套主題各自一份，跟著主題一起釋放）
const PETALS = {
  hibiscus: { t: { stops: [[0, '#6a0028'], [0.12, '#c00050'], [0.28, '#ff0a80'], [0.6, '#ff2592'], [1, '#ff5cb0']], vein: '#d00068', veinAlpha: 0.6, edge: '#ff9ed2', edgeAlpha: 0.5, seed: 11 }, m: { trans: 1.7, core: 0.12, tint: '#ff78b4', top: 1.2, gain: 0.8 } },
  coral: { t: { stops: [[0, '#7a0014'], [0.15, '#c40414'], [0.32, '#ff2020'], [0.65, '#ff4236'], [1, '#ff6c58']], vein: '#c01020', veinAlpha: 0.45, edge: '#ff9a86', edgeAlpha: 0.32, seed: 12 }, m: { trans: 1.5, core: 0.12, tint: '#ff8a60', top: 1.15, gain: 0.75 } },
  sunny: { t: { stops: [[0, '#b01400'], [0.13, '#e84a00'], [0.25, '#ffa000'], [0.42, '#ffc800'], [1, '#ffd800']], vein: '#f09a00', veinAlpha: 0.4, edge: '#fff07a', seed: 13 }, m: { trans: 0.7, core: 0.15, tint: '#ffd840', top: 1.1, gain: 0.85 } },
  blossom: { t: { stops: [[0, '#e9eeb0'], [0.25, '#fff8ea'], [1, '#ffffff']], vein: '#d8d0b0', veinAlpha: 0.22, veins: 7, edge: '#ffffff', seed: 14 }, m: { trans: 0.55, color: '#dcebff', top: 1.15, gain: 0.72, tint: '#ffffff', rough: 0.36, coat: 0.4, spec: 0.6, bump: 0.8 } },
  plumeria: { t: { stops: [[0, '#ff9500'], [0.2, '#ffb400'], [0.4, '#ffdf4a'], [0.62, '#fffbe6'], [1, '#ffffff']], vein: '#e8d8a8', veinAlpha: 0.16, veins: 7, edge: '#ffffff', seed: 15 }, m: { trans: 0.55, color: '#e2eeff', top: 1.1, gain: 0.72, tint: '#fff8e0', rough: 0.4, coat: 0.3, bump: 0.6 } },
  poppy: { t: { stops: [[0, '#1c1280'], [0.14, '#2336d0'], [0.4, '#1c5cff'], [0.75, '#3b80ff'], [1, '#6aa6ff']], vein: '#1c34c4', veinAlpha: 0.38, veins: 12, streak: 0.09, crepe: 0.4, edge: '#a4caff', edgeAlpha: 0.4, seed: 16 }, m: { trans: 1.5, core: 0.15, tint: '#8ab4ff', rough: 0.45, bump: 1.5, top: 1.15, gain: 0.8 } },
  clematis: { t: { stops: [[0, '#d8a0e0'], [0.12, '#7c14b8'], [0.5, '#7808cc'], [1, '#9a2cf0']], vein: '#4a0088', veinAlpha: 0.4, veins: 8, mid: 0.7, edge: '#a04cf0', seed: 17 }, m: { trans: 0.75, core: 0.2, tint: '#c060ff', top: 1, gain: 0.7 } },
  iris: { t: { stops: [[0, '#ffe04a'], [0.14, '#f8e8c0'], [0.24, '#a040d0'], [0.55, '#8214d4'], [1, '#a034f0']], vein: '#44008a', veinAlpha: 0.5, veins: 12, edge: '#b468f4', seed: 18 }, m: { trans: 0.8, core: 0.2, tint: '#c878ff', top: 1, gain: 0.7 } },
  pinky: { t: { stops: [[0, '#ffe04a'], [0.12, '#d8005c'], [0.32, '#ff1488'], [1, '#ff48ac']], vein: '#c80060', veinAlpha: 0.35, veins: 7, edge: '#ff8cc4', seed: 19, size: 256 }, m: { trans: 0.9, tint: '#ff70b8', top: 1.05, gain: 0.85 } },
}
const LEAVES = {
  citrus: { dark: '#12560e', base: '#2a7a16', light: '#7ec022', vein: '#c0e45a' },
  gloss: { dark: '#0a5a1a', base: '#16801e', light: '#5cbc26', vein: '#b0e45a' },
  dusk: { dark: '#12501a', base: '#24701e', light: '#72aa2a', vein: '#b4d45a' },
}
const BUILD = {
  hibiscus: S.hibiscus, coral: (o) => S.hibiscus({ column: '#ff4a40', columnTip: '#ffc27a', ...o }), sunny: (o) => S.hibiscus({ column: '#ff8a10', columnTip: '#ffd040', stigma: '#ff3010', ...o }),
  blossom: S.blossom, plumeria: S.plumeria, poppy: S.poppy, clematis: S.clematis, iris: S.iris, pinky: S.pinky, orange: S.orange, half: S.halfCitrus, slice: S.slice,
  bud: S.bud, plumbud: (o) => S.bud({ color: '#ffd23a', tip: '#ffffff', ...o }), hibbud: (o) => S.bud({ color: '#c80a30', tip: '#ff4a58', ...o }), violetbud: (o) => S.bud({ color: '#5a0c98', tip: '#8c28dc', ...o }), pinkbud: (o) => S.bud({ color: '#d00060', tip: '#ff4a9c', ...o }),
}
// 小東西：低面數、實例化。size 是原始大小，variants 是幾種長相，stalk 是花梗
const low = (fn, size, o = {}) => ({ size, variants: 2, stalk: size * 0.8, make: (k, stalk) => fn({ L: size, seed: 71 + k * 5, low: true, ...o }), ...(o.as ?? {}) })
const SMALL = {
  blossomS: low(S.blossom, 0.2, { n: 8 }), hibS: low((o) => BUILD.hibiscus(o), 0.2, { n: 11, as: { variants: 1 } }), coralS: low((o) => BUILD.coral(o), 0.2, { n: 11, as: { variants: 1 } }), sunnyS: low((o) => BUILD.sunny(o), 0.2, { n: 11, as: { variants: 1 } }),
  plumeriaS: low(S.plumeria, 0.2, { n: 9 }), poppyS: low(S.poppy, 0.2, { n: 10, as: { variants: 1 } }), clematisS: low(S.clematis, 0.2, { n: 9 }), pinky: low(S.pinky, 0.14, { n: 7 }),
}
for (const [k, o] of Object.entries({ bud: {}, plumbud: { fat: 0.24 }, hibbud: { fat: 0.24 }, violetbud: { fat: 0.24 }, pinkbud: {} })) SMALL[k] = { size: 0.2, variants: 1, bud: true, make: () => BUILD[k]({ L: 0.2, seed: 3, stalk: 1.1, low: true, ...o }) }
SMALL.orangeS = { size: 0.13, variants: 2, make: (k) => S.orange({ r: 0.13, seed: 5 + k * 3, stalk: 0.5, low: true }) }
const baseKind = (k) => ({ hibS: 'hibiscus', orangeS: 'orange' }[k] ?? k.replace(/S$/, ''))
// 點到時掉下來的花瓣顏色
const FALL = { hibiscus: '#ff2592', coral: '#ff4236', sunny: '#ffc400', blossom: '#ffffff', plumeria: '#fff3c4', poppy: '#3f82ff', clematis: '#8a1ce0', iris: '#9430ec', pinky: '#ff2f98', bud: '#fff8ea', plumbud: '#ffe27a', hibbud: '#f0203c', violetbud: '#8c28dc', pinkbud: '#ff2a86' }
const HEAVY = { half: 1, orange: 1, slice: 0.8 }

// 千禧花束（kit: 'candy'）：全部是充氣、鉻、果凍的造型，共用一個材質，顏色由 color 決定
const CANDY = { star: Y.star, heart: Y.heart, flower: Y.flower, fly: Y.butterfly, bow: Y.bow, cherry: Y.cherry, bubble: Y.bubble }
Object.assign(BUILD, CANDY); HEAVY.cherry = 1
const candy = (size, off, make) => ({ size, off, variants: 1, candy: true, make })
Object.assign(SMALL, {
  beadS: candy(0.08, 0.088, () => Y.bead({})), beadP: candy(0.08, 0.088, () => Y.bead({ kind: 2 })), bubbleS: candy(0.12, 0.13, () => Y.bubble({})),
})
const CANDY_LEAF = { gem: ['#28c8ff', '#a56bff'], foil: ['#ffffff'] }

export function buildTheme(id, layout) {
  const root = new THREE.Group(); root.name = `plants-${id}`
  const trash = [], keep = (x) => (trash.push(x), x), mats = {}
  const textured = (t) => { Object.values(t).forEach(keep); return t }
  const mat = (kind, slot) => {
    if (layout.kit) return (mats[slot === 'film' ? 'film' : 'gel'] ??= keep(slot === 'film' ? filmMat() : gelMat()))
    const k = slot === 'petals' ? kind : slot === 'parts' ? 'parts' : `${slot}-${kind === 'slice' ? 'lemon' : kind === 'half' ? 'grapefruit' : 'orange'}`
    return (mats[k] ??= keep(slot === 'petals' ? M.petalMat(textured(X.petalTexture(PETALS[kind].t)), PETALS[kind].m)
      : slot === 'parts' ? M.partMat()
      : k === 'rind-orange' ? M.rindMat(textured(X.rindTexture({ base: '#ff8400', light: '#ffab10', dark: '#f06000', seed: 3 })))
      : k === 'rind-grapefruit' ? M.rindMat(textured(X.rindTexture({ base: '#ff8a14', light: '#ffb02e', dark: '#f25c1c', seed: 4 })))
      : k === 'rind-lemon' ? M.rindMat(textured(X.rindTexture({ base: '#ffd400', light: '#ffe634', dark: '#f0b000', seed: 5 })))
      : k === 'flesh-grapefruit' ? M.fleshMat(textured(X.citrusTexture({ rind: '#ff8a14', pith: '#ffe9cf', flesh: '#f01c36', deep: '#b00424', bright: '#ff7c6c', seed: 6 })), 0.35)
      : M.fleshMat(textured(X.citrusTexture({ rind: '#ffd000', pith: '#fff8cc', flesh: '#ffdc1c', deep: '#f5b400', bright: '#fff79a', segments: 10, seed: 7 })), 1.0)))
  }
  const R = rng(id.length * 77 + 5), branches = [], leaves = {}
  // 每個 mesh 都登記，換細緻度時一起改。影子一律用最省的那級；小東西不投影子
  const LEVELS = ['high', 'mid', 'low'], meshes = [], quality = { level: 0 }
  const add = (mesh, shadow, order = -5) => {
    const r = pack(mesh.geometry).userData.ranges; mesh.castShadow = !!shadow; mesh.receiveShadow = true; meshes.push(mesh)
    mesh.renderOrder = order // 前面的花先畫，後面被擋住的葉子和機身就不用再算一次顏色（背景是 -1000、HELLO 是 -10）
    if (shadow) { mesh.onBeforeShadow = (a, b, c, d, g) => g.setDrawRange(...r[2]); mesh.onAfterShadow = (a, b, c, d, g) => g.setDrawRange(...r[quality.level]) }
    return mesh
  }
  const addLeaf = (type, host) => { host.dim = (host.dim ?? 1) * mix(0.5, 1, smooth(-0.3, 0.3, host.base.z) * 0.5 + smooth(0.2, 0.7, Math.hypot(host.base.x, host.base.y)) * 0.5);  (leaves[type] ??= []).push(host); return host }
  const quat = (dir, up) => { const z = dir.clone().normalize(), x = new THREE.Vector3().crossVectors(up, z); if (x.lengthSq() < 1e-4) x.crossVectors(V(1, 0.1, 0), z); x.normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z)) }
  const viewer = dirHero([0, 0.45, 0.9]), small = {}, count = { 花: 0, 果實: 0, 花苞: 0, 藤上小花: 0 }
  const LENS0 = V(0.2, -0.04, 0.7) // 鏡頭沒伸縮時的位置

  for (const b of [...layout.branches, ...layout.ring, ...layout.fill, ...layout.vines]) {
    let point, p0, p3, dEnd, face, normal = () => null
    const wob = [R() * 7, R() * 7]
    if (b.vine) { // 藤：沿機身表面的點（相機座標）走，固定在機身上
      const c = new THREE.CatmullRomCurve3(b.vine.map((q) => V(...q)), false, 'centripetal')
      normal = (s) => { const p = c.getPoint(s), ax = Math.sign(p.x) * 1.58; return Math.abs(p.x) > 1.58 && p.z > 0.09 ? V(p.x - ax, 0, p.z - 0.09).normalize() : Math.abs(p.x) > 1.9 ? V(Math.sign(p.x), 0, 0) : V(0, 0, 1) }
      point = (s) => { const n = normal(s), p = c.getPoint(s), t = c.getTangent(s), sd = new THREE.Vector3().crossVectors(n, t); return p.addScaledVector(n, 0.025 + 0.022 * Math.sin(s * 24 + wob[0])).addScaledVector(sd, 0.035 * Math.sin(s * 17 + wob[1])).sub(LENS0) }
      p0 = point(0); p3 = point(1); dEnd = c.getTangent(1)
    } else {
      let p1, p2
      if (b.ring) { // 繞著鏡頭一圈：[角度, 離鏡頭中心多遠, 往前多少]，莖從鏡頭口翻過金屬環
        const [deg, r, z] = b.ring, t = deg * Math.PI / 180, out = V(Math.cos(t), Math.sin(t), 0), near = r < 0.7
        p0 = V(-0.24, -0.17, -0.62).addScaledVector(out, 0.07); p3 = out.clone().multiplyScalar(r).setZ(z)
        dEnd = near ? out.clone().multiplyScalar(0.45).setZ(0.9).normalize() : out.clone().multiplyScalar(0.96).setZ(0.12).normalize()
        face = b.face ? V(...b.face).normalize() : out.clone().multiplyScalar(0.5).setZ(0.85).normalize()
        p1 = out.clone().multiplyScalar(0.4).setZ(near ? 0.05 : 0.92); p2 = p3.clone().addScaledVector(dEnd, -(near ? 0.25 : r * 0.42))
      } else {
        p0 = V(b.root[0] * 0.2 - 0.22, b.root[1] * 0.25 - 0.14, -0.62); /* 都從左下那叢葉子後面出發，莖尖才不會露在玻璃上 */ p3 = fromHero(b.end); dEnd = dirHero(b.dir); const D = p3.distanceTo(p0)
        p1 = b.via ? V(...b.via[0]) : V(b.root[0] * 1.15, b.root[1] * 1.15, Math.max(0.6, D * 0.36)); p2 = b.via ? fromHero(b.via[1]) : p3.clone().addScaledVector(dEnd, -D * 0.3)
      }
      if (layout.knot) p0 = V(...layout.knot) // 莖全部從鏡頭口那顆大珍珠後面長出來
      const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3)
      point = (s) => { const p = curve.getPoint(s), w = Math.sin(Math.PI * s) * 0.018; p.x += Math.sin(s * 9 + wob[0]) * w; p.y += Math.sin(s * 8 + wob[1]) * w; return p }
    }
    face ??= dEnd
    const thick = b.r ?? (b.vine ? 0.014 : 0.017), rings = b.vine ? 48 : b.ring ? 20 : 32, sides = b.ring || b.vine ? 6 : 8
    const br = { root: p0, tip: p3, f: b.f ?? 2, soft: b.soft ?? 0.85, vine: !!b.vine, rings, sides, ctr: [], heavy: 0, hosts: [], pts: [], nrm: [], ringS: [], samples: [], phase: [R() * 7, R() * 7, R() * 7], delay: b.vine ? 0.35 : (branches.length % 14) * 0.035 }
    const tangent = (s) => point(Math.min(1, s + 0.01)).sub(point(Math.max(0, s - 0.01))).normalize()
    let a = V(0, 1, 0)
    for (let i = 0; i <= rings; i++) {
      const s = i / rings, p = point(s), t = tangent(s); a.addScaledVector(t, -a.dot(t)).normalize(); const c = new THREE.Vector3().crossVectors(t, a), r = thick * mix(1.25, b.vine ? 0.35 : 0.8, s) * (b.vine ? 1 : mix(layout.kit ? 0.5 : 0.04, 1, smooth(0, 0.34, s))) * (1 + 0.06 * Math.sin(s * 40 + wob[0]))
      br.ringS.push(s); br.ctr.push(p)
      for (let k = 0; k <= sides; k++) { const th = k / sides * Math.PI * 2, n = a.clone().multiplyScalar(Math.cos(th)).addScaledVector(c, Math.sin(th)); br.nrm.push(n); br.pts.push(p.clone().addScaledVector(n, r)) }
    }
    const host = (s, dir, up, o) => { const h = { s, base: point(s), quat: quat(dir, up), scale: o.scale ?? 1, f: o.f, z: o.z ?? 0.16, lag: o.lag ?? 1, obj: null, insts: null, pop: 0, popV: 0, q: new THREE.Quaternion(), p: new THREE.Vector3() }; br.hosts.push(h); return h }
    const mark = (h, kind, r, off, bud, color) => { // 可以點的花果
      const fruit = !!HEAVY[baseKind(kind)]; h.bloom = { r, off, fruit, bud, color: color ?? FALL[baseKind(kind)] ?? '#ff5ab8', petals: bud ? 2 : r > 0.3 ? 7 : r > 0.17 ? 5 : 3 }
      count[bud ? '花苞' : b.vine ? '藤上小花' : fruit ? '果實' : '花']++
    }
    const put = (kind, opt, s, dir, up, stalk) => {
      const sm = SMALL[kind]
      if (sm) {
        const v = small[kind] ??= Array.from({ length: sm.variants }, () => []), k = Math.floor(R() * sm.variants), size = opt.L ?? opt.r ?? sm.size, sc = size / sm.size, fruit = kind === 'orangeS'
        const h = host(s, dir, up, { scale: sc, f: fruit ? 1.3 : mix(3.4, 2.3, Math.min(1, size / 0.25)), z: 0.13, lag: fruit ? 1.3 : 1 }); h.tint = R(); h.color = opt.color; v[k].push(h)
        mark(h, kind, size * (sm.bud ? 0.75 : 0.9), sm.off ?? (sm.stalk ?? 0) + (sm.bud ? 0.3 : fruit ? 0.19 : 0.03), sm.bud, h.color); br.samples.push({ s, h, off: V(0, 0, h.bloom.off * sc), r: size * 0.8 }); return
      }
      const parts = BUILD[kind](opt), g = new THREE.Group()
      for (const slot of ['petals', 'rind', 'flesh', 'parts', 'gel', 'film']) if (parts[slot]) {
        let geo = keep(parts[slot]); if (stalk) geo.translate(0, 0, stalk)
        const m = new THREE.Mesh(geo, mat(kind, slot)); g.add(add(m, slot !== 'parts' && slot !== 'film'))
      }
      if (stalk) { const geo = keep(S.stalk(stalk, thick * 0.6)), m = new THREE.Mesh(geo, mat(kind, 'parts')); g.add(add(m)) }
      const heavy = HEAVY[kind] ?? 0; br.heavy = Math.max(br.heavy, heavy)
      const h = host(s, dir, up, { f: heavy ? 0.95 : mix(3.2, 1.5, Math.min(1, parts.reach / 0.7)), z: heavy ? 0.1 : 0.14, lag: heavy ? 1.3 : 0.8 }); h.obj = g; root.add(g); mark(h, kind, parts.reach * 0.9, (stalk ?? 0) + parts.reach * (heavy ? (kind === 'half' ? 0.8 : 1.2) : layout.kit ? 0.4 : 0.15), false, opt.color)
      br.samples.push({ s, h, off: V(0, 0, parts.reach * (heavy ? 1 : 0.3) + (stalk ?? 0)), r: parts.reach * 0.85 })
    }
    if (b.head) { const [kind, o] = b.head; put(kind, o, 1, face, o.up ? dirHero(o.up) : viewer.clone().applyAxisAngle(face, o.roll ?? R() * 6)) }
    for (const it of b.items ?? []) {
      const dir = dirHero(it.dir)
      if (it.leaf) addLeaf(it.type ?? layout.leaf, Object.assign(host(it.s, dir, dirHero(it.up ?? [0, 0.5, 0.9]), { scale: it.leaf * R.range(0.94, 1.06), f: mix(3, 1.6, it.leaf), lag: 1.1 }), { tint: R() }))
      else put(it.kind[0], it.kind[1], it.s, dir, viewer, it.stalk)
    }
    for (const [s, turn, size, type] of b.leaves ?? []) {
      const t = tangent(s), side = new THREE.Vector3().crossVectors(t, V(0, 1, 0)).normalize(), dir = side.applyAxisAngle(t, turn * Math.PI * 2 + R.range(-0.3, 0.3)).multiplyScalar(0.85).addScaledVector(t, 0.55)
      addLeaf(type ?? layout.leaf, Object.assign(host(s, dir, viewer.clone().add(V(R.range(-0.4, 0.4), R.range(-0.2, 0.5), 0)), { scale: size, f: mix(3, 1.7, size), lag: 1.1 }), { tint: R() }))
    }
    // 自動長的葉子 lv:[片數, 大小] 和小花 mini:[[種類, 朵數, 大小]]，沿莖錯開
    if (b.ring || b.vine) {
      const lo = b.vine ? 0.1 : b.ring[1] < 0.7 ? 0.5 : 0.5, [n, size, type] = b.lv ?? [0, 0]
      const around = (s, i, lift) => { // 往旁邊長，但不往機身裡鑽
        const t = tangent(s), nm = b.vine ? normal(s) : V(face.x * 0.6, face.y * 0.6, 1).normalize(), sd = new THREE.Vector3().crossVectors(nm, t).normalize()
        return { nm, dir: t.multiplyScalar(R.range(0.35, 0.65)).addScaledVector(sd, (i % 2 ? 1 : -1) * R.range(0.7, 1)).addScaledVector(nm, lift + R.range(-0.08, 0.15)) }
      }
      for (let i = 0; i < n; i++) { const s = mix(lo, 0.98, (i + R.range(0.1, 0.7)) / n), { nm, dir } = around(s, i, b.vine ? 0.22 : 0.28), sz = size * R.range(0.75, 1.2); addLeaf(type ?? layout.leaf, Object.assign(host(s, dir, nm.add(V(R.range(-0.3, 0.3), R.range(-0.1, 0.4), 0)), { scale: sz, f: mix(3, 1.8, sz), lag: 1.1 }), { tint: R(), dim: b.ring?.[1] < 0.5 ? 0.8 : 1 })) }
      for (const [kind, m, sz] of b.mini ?? []) for (let i = 0; i < m; i++) { const s = b.vine ? mix(0.2, 0.99, (i + R.range(0.2, 0.8)) / m) : R.range(0.7, 0.88), { nm, dir } = around(s, i + (kind.length % 2), 0.9); put(kind, { L: sz * R.range(0.85, 1.15) }, s, dir, nm.applyAxisAngle(dir.clone().normalize(), R() * 6)) }
    }
    if (!b.ring && !b.vine && !layout.kit) for (const s of [0.31, 0.39]) { // 鏡頭深處的暗葉，把莖的根部藏起來
      const t = tangent(s), out = V(p3.x - p0.x, p3.y - p0.y, 0).normalize().applyAxisAngle(V(0, 0, 1), R.range(-1.3, 1.3))
      addLeaf(layout.leaf, Object.assign(host(s, out.multiplyScalar(0.55).add(t), viewer, { scale: R.range(0.3, 0.4), f: 2.6, lag: 1 }), { tint: R() * 0.2, dim: s < 0.35 ? 0.5 : 0.7 }))
    }
    if (!b.vine) for (const s of [0.4, 0.55, 0.7, 0.85, 1]) br.samples.push({ s, base: point(s), r: 0.12 })
    branches.push(br)
  }

  // 不讓葉子、花苞、小花從大花的花瓣中間穿出來：葉子縮短到花瓣前，花苞和小花往旁邊歪
  const big = branches.flatMap((b) => b.hosts).filter((h) => h.bloom && !h.bloom.bud && !h.bloom.fruit && h.bloom.r > 0.08).map((h) => { const n = V(0, 0, 1).applyQuaternion(h.quat), r = h.bloom.r; return { h, n, r, c: h.base.clone().addScaledVector(n, h.bloom.off * h.scale + r * 0.12) } })
  const through = (h, len) => { // 從莖往外的那條線，在多遠的地方穿過花瓣（沒有就回傳 null）
    const d = V(0, 0, 1).applyQuaternion(h.quat); let at = null
    for (const f of big) { if (f.h === h) continue; const k = d.dot(f.n); if (Math.abs(k) < 0.05) continue; for (const back of [0, -0.3]) { const c = f.c.clone().addScaledVector(f.n, back * f.r), t = c.clone().sub(h.base).dot(f.n) / k; if (t > 0 && t < len && d.clone().multiplyScalar(t).add(h.base).distanceTo(c) < f.r * 1.08 && t < (at ?? 9)) at = t } }
    return at
  }
  const fixed = { 葉: 0, 花: 0, 剩: 0 }, axis = V(0, 0, 0), away = new THREE.Quaternion()
  for (const h of Object.values(leaves).flat()) { const t = through(h, h.scale * 1.05); if (t === null) continue; fixed.葉++; h.scale = Math.max(0.001, t < 0.1 ? 0 : t * 0.92) }
  for (const h of Object.values(small).flat(2)) {
    const len = (h.bloom.off * h.scale + h.bloom.r * 0.5) * 1.1; if (through(h, len) === null) continue
    const was = h.quat.clone(); let ok = false
    for (let i = 1; i <= 40 && !ok; i++) { const th = i * 2.4; axis.set(Math.cos(th), Math.sin(th), 0).applyQuaternion(was); h.quat.copy(away.setFromAxisAngle(axis, 0.25 + i * 0.035)).multiply(was); ok = through(h, len) === null }
    ok ? fixed.花++ : (h.quat.copy(was), fixed.剩++)
  }

  // 莖：全部合成一個 mesh，每格由 springs 改頂點
  let nv = 0; for (const br of branches) { br.offset = nv; nv += (br.rings + 1) * (br.sides + 1) }
  const stemGeo = keep(new THREE.BufferGeometry()), stemIx = [[], [], []], colr = new Float32Array(nv * 3), c0 = col(layout.stem[0]), c1 = col(layout.stem[1])
  for (const { offset, rings, sides, vine } of branches) for (let i = 0; i <= rings; i++) for (let k = 0; k <= sides; k++) {
    const q = offset + i * (sides + 1) + k, s = i / rings, c = c0.clone().lerp(c1, s).multiplyScalar(vine || layout.kit ? 1 : mix(0.02, 1, smooth(0.08, 0.42, s))); c.toArray(colr, q * 3)
  }
  stemGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage)); stemGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage))
  if (layout.kit) stemGeo.setAttribute('aThin', new THREE.BufferAttribute(new Float32Array(nv).fill(1), 1)) // 果凍軟管
  stemGeo.setAttribute('color', new THREE.BufferAttribute(colr, 3)); if (!layout.kit) stemGeo.setAttribute('aThin', new THREE.BufferAttribute(new Float32Array(nv), 1)); 
  for (const b of branches) gridIndex(b.sides, b.rings, [3, 6]).forEach((a, t) => { for (const i of a) stemIx[t].push(i + b.offset) }); stemGeo.userData = { ix: stemIx }
  const stem = new THREE.Mesh(stemGeo, mat('', 'parts')); stem.frustumCulled = false; root.add(add(stem, true, -2))

  const instanced = [], trims = [], instance = (list, hosts, tint, shadow, leaf) => {
    const c = new THREE.Color(); hosts.forEach((h, i) => { h.insts = []; h.idx = i })
    for (const [geo, m] of list) {
      const mesh = new THREE.InstancedMesh(keep(geo), m, hosts.length); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      hosts.forEach((h, i) => { h.insts.push(mesh); tint(h, c); mesh.setColorAt(i, c) })
      keep({ dispose: () => mesh.dispose() }); root.add(add(mesh, shadow, leaf ? -3 : -4)); instanced.push(mesh); if (leaf) trims.push({ mesh, hosts })
    }
  }
  // 葉子：每種 3 個不同捲度，用實例重複
  const pal = LEAVES[layout.leaf], leafTex = !layout.kit && Object.keys(leaves).some((t) => t !== 'monstera') ? textured(X.leafTexture({ ...pal, seed: 21, pairs: layout.leaf === 'citrus' ? 10 : 8 })) : null
  const leafM = leafTex && keep(M.leafMat(leafTex))
  for (const [type, hosts] of Object.entries(leaves)) {
    const m = layout.kit ? mat('', 'gel') : type === 'monstera' ? keep(M.leafMat(textured(X.monsteraTexture({ ...pal, seed: 22 })))) : leafM
    const shapes = { citrus: [[0.2, 0.75, 0.55], [0.19, 1.25, 0.4], [0.215, 0.35, 0.7]], gloss: [[0.25, 0.8, 0.5], [0.23, 1.3, 0.35], [0.27, 0.4, 0.6]], dusk: [[0.21, 0.8, 0.5], [0.19, 1.3, 0.4], [0.23, 0.4, 0.7]], blade: [[0.07, 0.9, 0.8]], monstera: [[0, 0.6], [0, 1.0]], gem: [[0.2, 0.25]], foil: [[0.17, 0.35]] }[type]
    for (const lowRes of [false, true]) shapes.forEach(([w, curl, fold], k) => { // 小葉用低面數
      const mine = hosts.filter((h, i) => i % shapes.length === k && (!layout.kit && type !== 'monstera' && h.scale < 0.45) === lowRes).sort((a, b) => b.scale * (b.dim ?? 1) + b.tint * 0.25 - a.scale * (a.dim ?? 1) - a.tint * 0.25); if (!mine.length) return // 大的排前面，減葉子時從最後面減
      const geo = layout.kit ? Y.pad({ w, curl, kind: type === 'gem' ? 1 : 0 }) : type === 'monstera' ? S.monstera({ seed: k + 1, curl }) : S.leaf({ w, curl, fold, wave: 0.016 + k * 0.007, seed: k * 3 + 1, serr: type === 'dusk' ? 0.05 : 0, low: lowRes })
      instance([[geo, m]], mine, (h, c) => { if (layout.kit) { const p = CANDY_LEAF[type]; return c.set(p[Math.floor(h.tint * p.length) % p.length]) } const q = mix(0.72, 1.3, h.tint) * (h.dim ?? 1); c.setRGB(q * mix(0.9, 1.25, h.tint), q, q * 0.85) }, !lowRes, true)
    })
  }
  // 小花、花苞、小果實
  for (const [kind, vs] of Object.entries(small)) vs.forEach((mine, k) => {
    if (!mine.length) return
    const sm = SMALL[kind], g = sm.make(k), list = []; let parts = g.parts
    if (sm.stalk) { g.petals.translate(0, 0, sm.stalk); parts.translate(0, 0, sm.stalk); parts = merge([parts, S.stalk(sm.stalk, sm.size * 0.045)]) }
    if (sm.candy) return instance([[g.gel ?? g.film, mat('', g.film ? 'film' : 'gel')]], mine, (h, c) => c.set(h.color ?? '#ffffff'), !g.film)
    if (g.petals) list.push([g.petals, mat(baseKind(kind), 'petals')]); if (g.rind) list.push([g.rind, mat('orange', 'rind')]); list.push([parts, mat('', 'parts')])
    instance(list, mine, (h, c) => { const q = mix(0.82, 1.08, h.tint); c.setRGB(q, q * mix(0.92, 1.06, (h.tint * 7) % 1), q) })
  })
  return { id, root, branches, stem, instanced, // 換細緻度：面數立刻換；多的葉子先縮小再不畫（springs 處理），所以不會閃
    setQuality(id, now) {
      quality.level = Math.max(0, LEVELS.indexOf(id)); for (const m of meshes) m.geometry.setDrawRange(...m.geometry.userData.ranges[quality.level])
      for (const t of trims) { t.keep = Math.max(1, Math.round(t.hosts.length * [1, 0.72, 0.5][quality.level])); t.mesh.count = now ? t.keep : t.hosts.length; t.hosts.forEach((h, i) => { h.want = i < t.keep ? 1 : 0; if (now) h.show = h.want }) }
    },
    // 換走一陣子後把顯示卡裡的東西還回去；資料還在，切回來會自動重新上傳
    release() { for (const x of trash) if (!x.isMaterial) x.dispose(); for (const m of instanced) m.dispose() },
    trim() { for (const t of trims) t.mesh.count = t.keep ?? t.hosts.length },
    stats: () => { const n = (m, t) => m.geometry.userData.ranges[t][1] / 3 * (m.isInstancedMesh ? m.count : 1), sum = (l, t) => Math.round(l.reduce((s, m) => s + n(m, t), 0)); return { triangles: sum(meshes, quality.level), 影子: sum(meshes.filter((m) => m.castShadow), 2), ...count, 繪製次數: meshes.length, 避開穿插: fixed, 投影子: meshes.filter((m) => m.castShadow).length, leaves: Object.values(leaves).flat().filter((h) => h.want !== 0).length, branches: branches.length } }, dispose: () => trash.forEach((x) => x.dispose()) }
}

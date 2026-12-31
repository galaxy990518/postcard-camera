// 會動的部分：點擊範圍、拖曳、每個零件的動作，還有沒人碰時的小動作
import * as THREE from 'three'
import { rng, clamp, lerp, smooth } from './geo.js'
import { HX, HY, HZ, LENS, FINDER, SCREEN } from './body.js'
import { VIEW_Z } from './viewfinder.js'
import { EXTEND } from './lens.js'
import { SHUTTER, DIAL, WHEEL, DOT, DIAL_STEP, EYE } from './details.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const QUIET = 1.6 // 多久沒人碰，才開始自己動
const TURN = 1.25 // 鏡頭環轉多少（弧度）會完全伸出；往哪邊轉都會伸

export function createPlay({ inner, lens, dial, wheel, dot, button, eye, lids, iris, strap, light, halo, mats, anchor, screen, view, hooks }) {
  const { m } = mats
  // —— 點擊範圍：看不見的簡單形狀，比零件大一圈；機身也放一塊，擋住背後的零件 ——
  const geos = [], targets = [], none = new THREE.MeshBasicMaterial()
  const area = (name, geo, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, none); o.visible = false; o.name = name; o.position.set(x, y, z); parent.add(o); geos.push(geo); targets.push(o); return o }
  const cyl = (r, h) => new THREE.CylinderGeometry(r, r, h, 20)
  area('', new THREE.BoxGeometry(HX * 2, HY * 2, HZ * 2), inner)
  area('shutter', cyl(0.42, 0.42), inner, SHUTTER.x, HY + 0.17, 0)
  area('dial', cyl(0.39, 0.38), inner, DIAL.x, HY + 0.15, 0)
  area('finder', new THREE.BoxGeometry(FINDER.w + 0.08, FINDER.h + 0.08, 0.12), inner, FINDER.x, FINDER.y, HZ + 0.02)
  area('wheel', cyl(0.36, 0.3).rotateX(Math.PI / 2), inner, WHEEL.x, WHEEL.y, -HZ - 0.08)
  area('dot', cyl(0.2, 0.24).rotateX(Math.PI / 2), inner, DOT.x, DOT.y, -HZ - 0.06)
  // 鏡頭環：外圈加上正面的金屬環；中間留空給花
  area('screen', new THREE.BoxGeometry(SCREEN.w, SCREEN.h, 0.04), inner, SCREEN.x, SCREEN.y, -HZ - 0.05) // 只有取景時接手
  const tube = (r0, r1, z0, z1) => new THREE.LatheGeometry([V(r1, z0), V(r1, z1), V(r0, z1), V(r0, z0)].map((p) => new THREE.Vector2(p.x, p.y)), 32).rotateX(Math.PI / 2)
  area('ring', tube(0.7, 1.06, 0.45, 0.72), lens.base); area('ring', tube(0.7, 0.95, 0.4, 0.86), lens.mid); area('ring', tube(0.7, 0.9, 0.5, 1.02), lens.tip)
  const loop = new THREE.CatmullRomCurve3([[0.1, -0.08], [0.26, -0.33], [0.3, -0.85], [0.28, -1.3], [0.46, -1.52], [0.7, -1.3], [0.72, -0.85], [0.52, -0.5], [0.22, -0.2]].map(([x, y]) => V(x, y, -x * 0.4)))
  area('cord', new THREE.TubeGeometry(loop, 28, 0.14, 6), strap.cord)
  area('charm', new THREE.SphereGeometry(0.27, 12, 8), strap.charm, 0.055, -0.66, 0.05)
  none.side = THREE.DoubleSide

  const caster = new THREE.Raycaster(), last = new THREE.Ray(), hits = []
  function pick(ray) {
    caster.ray.copy(ray); hits.length = 0
    inner.updateWorldMatrix(true, true)
    caster.intersectObjects(targets, false, hits)
    const h = hits[0]
    return h?.object.name && (h.object.name !== 'screen' || (view.active && mode === 'frame')) ? { name: h.object.name, point: h.point.clone() } : null
  }

  // —— 旋鈕：把手指的移動換算成繞軸的角度。正面看是畫圈，側面看是左右撥 ——
  const c = V(), axis = V(), P = V(), P0 = V(), r = V(), d = V(), tan = V(), plane = new THREE.Plane()
  function spinStart(k, ray, point) { k.R = Math.max(0.2, k.radius); plane.setFromNormalAndCoplanarPoint(ray.direction, point); P0.copy(point) }
  function spinDelta(k, ray) {
    if (!ray.intersectPlane(plane, P)) return 0
    k.obj.getWorldPosition(c); axis.copy(k.axis).transformDirection(k.obj.matrixWorld); const R = k.R * k.obj.matrixWorld.getMaxScaleOnAxis()
    r.copy(P).sub(c); r.addScaledVector(axis, -r.dot(axis))
    d.copy(ray.direction).negate(); d.addScaledVector(axis, -d.dot(axis)) // 朝向觀眾那一側的分量：0＝正對軸心
    const side = d.length(), short = Math.sqrt(Math.max(0, R * R - r.lengthSq())); if (side > 1e-3) r.addScaledVector(d, short * Math.min(1, side) / side)
    tan.copy(axis).cross(r); const da = P.clone().sub(P0).dot(tan) / Math.max(r.lengthSq(), R * R * 0.3)
    P0.copy(P); return clamp(da, -0.9, 0.9)
  }

  const knob = (obj, ax, radius) => ({ obj, axis: ax, radius, raw: 0, shown: 0, v: 0, goal: null })
  const kd = knob(dial, V(0, 1, 0), 0.3), kw = knob(wheel, V(0, 0, 1), 0.28), kr = knob(lens.base, V(0, 0, 1), 0.95)
  // 段落感：靠近格子時吸住，過半格就跳過去
  const notch = (a) => { const x = a / DIAL_STEP, n = Math.round(x), f = x - n; return (n + Math.sign(f) * 0.5 * Math.pow(Math.abs(f) * 2, 2.6)) * DIAL_STEP }
  const settle = (k, dir = 0) => { k.goal = (Math.round((k.goal ?? k.raw) / DIAL_STEP) + dir) * DIAL_STEP }
  function moveKnob(k, dt, held) {
    if (held) { k.goal = null; const t = notch(k.raw); k.v = (t - k.shown) / Math.max(dt, 1e-3) * 0.3; k.shown += (t - k.shown) * Math.min(1, dt * 38); return }
    if (k.goal === null) return
    const n = 3, h = dt / n; for (let i = 0; i < n; i++) { k.v += (k.goal - k.shown) * 900 * h; k.v *= Math.exp(-26 * h); k.shown += k.v * h }
    k.raw = k.goal
  }

  // —— 取景拖曳：射線打在螢幕平面上。螢幕朝背面，看的人的右邊是機身的 -X ——
  const local = new THREE.Ray(), back = new THREE.Matrix4(), flat = new THREE.Plane(V(0, 0, 1), -VIEW_Z), S = V(), S0 = V()
  function onScreen(ray, out) { inner.updateWorldMatrix(true, false); local.copy(ray).applyMatrix4(back.copy(inner.matrixWorld).invert()); return local.intersectPlane(flat, out) }

  // —— 狀態 ——
  let mode = 'home', spin = 0, held = null, travel = 0, quiet = 0, seenAt = -9, now = 0
  let shot = -1, btn = 0, btnV = 0, dotY = 0, dotV = 0, blink = -1, wink = -1, on = false, glow = 0, fromUser = null
  let bag = [3, 1, 0, 2] // 開場先做最看得出來的，之後五種洗牌輪流
  const kick = { z: 0, vz: 0, rx: 0, vrx: 0 }, look = { x: 0, y: 0, tx: 0, ty: 0 }, rnd = rng(20261231)
  let next = 2.2, lastPick = -1, focus = -1, zoomed = 0.35, wheelWas = 0, ringV = 0, ext = 0, extV = 0
  const o = V(), q = V(), inv = new THREE.Matrix4()

  const fire = () => { shot = 0; kick.vz -= 1.9; kick.vrx -= 0.75 }
  const framing = () => mode === 'frame' // 取景時快門和圓鈕只通知總管
  const toggle = () => { on = !on }
  const spring = (x, v, goal, k, damp, dt) => { const n = 3, h = dt / n; for (let i = 0; i < n; i++) { v += (goal - x) * k * h; v *= Math.exp(-damp * h); x += v * h } return [x, v] }

  return {
    press(ray) {
      const h = pick(ray); last.copy(ray); seenAt = now
      if (!h) return false
      held = h.name; travel = 0; quiet = 0
      if (held === 'shutter') { if (framing()) hooks.shutter(); else fire() }
      else if (held === 'screen') onScreen(ray, S0)
      else if (held === 'dial') spinStart(kd, ray, h.point), kd.raw = kd.goal ?? kd.raw
      else if (held === 'wheel') spinStart(kw, ray, h.point), kw.raw = kw.goal ?? kw.raw
      else if (held === 'ring') { spinStart(kr, ray, h.point); ringV = 0 }
      else if (held === 'dot') { if (framing()) hooks.shutter(); else toggle() }
      else if (held === 'finder') blink = 0
      else strap.grab(held, ray, h.point)
      return true
    },
    drag(ray, dx, dy) {
      last.copy(ray); seenAt = now; quiet = 0; travel += Math.hypot(dx, dy)
      if (held === 'screen') { if (view.active && onScreen(ray, S)) { view.pan(-(S.x - S0.x) / SCREEN.w, -(S.y - S0.y) / SCREEN.h); S0.copy(S) } }
      else if (held === 'dial') kd.raw += spinDelta(kd, ray)
      else if (held === 'wheel') kw.raw += spinDelta(kw, ray)
      else if (held === 'ring') { const a = spinDelta(kr, ray), over = Math.abs(kr.raw) > TURN && Math.sign(a) === Math.sign(kr.raw); kr.raw += over ? a * 0.18 : a; ringV = a * 60 }
      else strap.pull(ray)
    },
    release() {
      if (held === 'dial') settle(kd, travel < 0.012 ? -1 : 0)
      if (held === 'wheel') settle(kw, travel < 0.012 ? (view.active && mode === 'frame' ? 1 : -1) : 0) // 取景時點一下是放大
      strap.release(); held = null; quiet = 0
    },
    hover(ray) { last.copy(ray); seenAt = now; return !!pick(ray) },
    pressShutter() { btnV = -4.6; fire() },
    screen(texture) { fromUser = texture; on = !!texture },
    setTheme(standby) { screen.standby = standby },
    setMode(next) { mode = next; if (mode === 'frame' || mode === 'print') { wink = blink = -1; if (focus >= 0) focus = Math.max(focus, 1.15) } },
    // 滑桿改倍率時，轉輪跟著轉
    spinWheel(d) { spin += d * 8 * DIAL_STEP },
    update(dt, time) {
      now = time; quiet = held ? 0 : quiet + dt
      // 沒人碰：隔幾秒做一個小動作，五種輪流
      if (mode !== 'frame' && mode !== 'print' && quiet > QUIET && time > next) {
        if (!bag.length) { bag = [0, 1, 2, 3, 4]; for (let i = 4; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]] } if (bag[0] === lastPick) bag.push(bag.shift()) }
        const k = bag.shift(); lastPick = k; next = time + 1.7 + rnd() * 1.7
        if (k === 0) wink = 0; else if (k === 1) settle(kd, (rnd() < 0.5 ? 1 : -1) * (2 + Math.floor(rnd() * 2))); else if (k === 2) blink = 0; else if (k === 3) focus = 0; else { look.tx = rnd() * 2 - 1; look.ty = rnd() * 1.4 - 0.7; blink = -0.25 }
      } else if (quiet <= QUIET) next = Math.max(next, time + 1)

      // 快門鈕、圓鈕
      ;[btn, btnV] = spring(btn, btnV, held === 'shutter' ? -0.08 : 0, 1500, held === 'shutter' ? 60 : 24, dt); button.position.y = HY + clamp(btn, -0.085, 0.02)
      ;[dotY, dotV] = spring(dotY, dotV, held === 'dot' ? 0.045 : 0, 1500, held === 'dot' ? 60 : 26, dt); dot.position.z = -0.5 + clamp(dotY, -0.01, 0.05)

      // 閃光：0.07 秒後亮到最強，再很快暗掉
      if (shot >= 0) { shot += dt; if (shot > 1.2) shot = -1 }
      const f = shot < 0.05 ? 0 : shot < 0.085 ? (shot - 0.05) / 0.035 : Math.exp(-(shot - 0.085) * 9) * (shot < 0 ? 0 : 1)
      light.intensity = f * 44; m.glow.emissiveIntensity = 1.1 + f * 14; halo.material.opacity = f; halo.scale.setScalar(2 + 2.2 * f); halo.visible = f > 0.01

      // 整台往後一頓
      ;[kick.z, kick.vz] = spring(kick.z, kick.vz, 0, 150, 9, dt); [kick.rx, kick.vrx] = spring(kick.rx, kick.vrx, 0, 130, 8, dt)
      inner.position.z = kick.z; inner.rotation.x = kick.rx

      // 轉盤、轉輪、鏡頭環
      moveKnob(kd, dt, held === 'dial'); dial.rotation.y = kd.shown
      moveKnob(kw, dt, held === 'wheel'); wheel.rotation.z = kw.shown + spin
      if (held !== 'ring') { kr.raw += ringV * dt; ringV *= Math.exp(-6 * dt); if (Math.abs(kr.raw) > TURN) { kr.raw += (Math.sign(kr.raw) * TURN - kr.raw) * Math.min(1, dt * 12); ringV *= 0.7 } } else ringV *= Math.exp(-10 * dt)
      kr.shown += (kr.raw - kr.shown) * Math.min(1, dt * 24)
      // 自動對焦：鏡頭筒伸一下、來回微調、縮回
      let turn = kr.shown
      if (focus >= 0) { focus += dt; const w = smooth(0, 0.35, focus) * (1 - smooth(1.15, 1.6, focus)); turn += (kr.shown > 0.6 ? -1 : 1) * w * (0.62 + 0.13 * Math.sin(focus * 15) * Math.exp(-focus * 1.6)); if (focus > 1.6 || held === 'ring') { kr.raw = kr.shown = turn; focus = -1 } }
      for (const k of ['base', 'mid', 'tip']) lens[k].rotation.z = turn
      ;[ext, extV] = spring(ext, extV, EXTEND * clamp(Math.abs(turn) / TURN), 420, 30, dt)
      lens.mid.position.z = ext * 0.5; lens.tip.position.z = lens.core.position.z = ext
      inner.updateMatrix(); anchor.position.set(LENS.x, LENS.y, 0.7 + ext).applyMatrix4(inner.matrix)

      // 光圈：慢慢呼吸；拍照時縮到最小再彈開；轉鏡頭環也會帶動一點
      let a = 0.42 + 0.1 * Math.sin(time * 0.9) + 0.03 * Math.sin(time * 2.3) - 0.22 * ext / EXTEND
      if (wink >= 0) { wink += dt; a = lerp(a, 0.92, Math.sin(clamp(wink / 0.7) * Math.PI) ** 2); if (wink > 0.7) wink = -1 }
      if (shot >= 0) a = lerp(a, 1, smooth(0.0, 0.07, shot) * (1 - smooth(0.17, 0.62, shot)))
      iris.set(a)

      // 小眼睛：看滑鼠；沒滑鼠就看前面或自己亂瞄
      if (now - seenAt < 2.5) {
        inv.copy(inner.matrixWorld).invert(); o.copy(last.origin).applyMatrix4(inv); q.copy(last.direction).transformDirection(inv)
        const s = Math.abs(q.z) > 1e-3 ? (1.6 - o.z) / q.z : 0; o.addScaledVector(q, s)
        const front = s > 0 && q.z < 0; look.tx = front ? clamp((o.x - EYE.x) / 1.6, -1, 1) : 0; look.ty = front ? clamp((o.y - EYE.y) / 1.1, -1, 1) : 0
      } else if (quiet < QUIET) look.tx = look.ty = 0
      const kl = Math.min(1, dt * 11); look.x += (look.tx - look.x) * kl; look.y += (look.ty - look.y) * kl
      eye.rotation.set(-look.y * 0.5, look.x * 0.62, 0); eye.position.set(EYE.x + look.x * 0.042, EYE.y + look.y * 0.014, EYE.z)
      if (blink > -1) { blink += dt; if (blink > 0.34) blink = -1 }
      const b = blink > 0 ? smooth(0, 0.09, blink) * (1 - smooth(0.15, 0.32, blink)) : 0
      lids.forEach((l) => { l.scale.y = l.userData.dir * Math.max(0.001, b); l.visible = b > 0.01 })

      // 螢幕：亮起時快速閃一下再穩住；轉輪把待機畫面拉近拉遠
      glow += ((on ? 1 : 0) - glow) * Math.min(1, dt * (on ? 9 : 14)); const map = fromUser ?? screen.standby
      if (m.screen.emissiveMap !== map) m.screen.emissiveMap = map
      m.screen.emissive.setScalar(glow < 0.004 ? 0 : glow * (1.08 + 0.35 * glow * (1 - glow) * 4))
      const turned = kw.shown - wheelWas; wheelWas = kw.shown
      if (!view.active || mode !== 'frame') zoomed = clamp(zoomed + turned * 0.36, 0, 0.95)
      else if (Math.abs(turned) > 1e-5 && view.zoomBy(turned / (8 * DIAL_STEP))) hooks.zoom()
      const zoom = Math.exp(zoomed); screen.standby.repeat.setScalar(1 / zoom); screen.standby.offset.set(0.6 * (1 - 1 / zoom), 0.46 * (1 - 1 / zoom))

      strap.update(dt, time)
    },
    state: () => ({ held, dial: kd.shown / DIAL_STEP, wheel: kw.shown / DIAL_STEP, ring: kr.shown, ext, on, focus, blink, wink, look: [look.x, look.y], button: button.position.y - HY, lens: anchor.position.toArray() }),
    dispose() { geos.forEach((g) => g.dispose()); none.dispose() },
  }
}

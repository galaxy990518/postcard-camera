// 手腕繩、金屬環、小鍊子、吊飾，和它們的擺盪
import * as THREE from 'three'
import { make, gridIndex, lathe, move, merge, fill, clamp, cut } from './geo.js'
import { braidAt } from './textures.js'

const V3 = (x, y, z) => new THREE.Vector3(x, y, z)
const PIVOT = V3(2.17, 0.62, 0)

// 有起伏的編織管
function rope(points, R) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'), L = curve.getLength(), n = cut(260), seg = cut(22, 8)
  const vLen = 0.2, F = curve.computeFrenetFrames(n), pos = [], nor = [], uv = []
  for (let j = 0; j <= n; j++) {
    const c = curve.getPointAt(j / n), v = j / n * L / vLen
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), N = F.normals[j], B = F.binormals[j], r = R * (0.9 + 0.13 * braidAt((i % seg) / seg, v).h)
      const nx = N.x * x + B.x * y, ny = N.y * x + B.y * y, nz = N.z * x + B.z * y
      pos.push(c.x + nx * r, c.y + ny * r, c.z + nz * r); nor.push(nx, ny, nz); uv.push(i / seg, v)
    }
  }
  return make(pos, nor, uv, gridIndex(seg + 1, n + 1))
}
const torus = (R, r, a = 40, b = 12) => fill(new THREE.TorusGeometry(R, r, cut(b, 6), cut(a, 12)))
const link = () => torus(0.032, 0.0095, 18, 8).scale(0.78, 1.25, 1)

function leaf(len, w, bend) {
  const pos = [], uv = [], nx = cut(8, 4), ny = cut(14, 6)
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const t = j / ny, s = i / nx * 2 - 1, ww = w * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.8) + 0.002
    pos.push(s * ww, t * len, -bend * t * t + Math.abs(s) * ww * 0.35 + Math.sin(t * 16) * 0.003 * Math.abs(s)); uv.push(i / nx, t)
  }
  return make(pos, null, uv, gridIndex(nx + 1, ny + 1))
}

export function buildStrap(m) {
  const group = new THREE.Group(), geos = []
  const mesh = (g, mat, parent, shadow = true) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = shadow; geos.push(g); parent.add(o); return o }
  // 固定在機身上的底座和吊環
  mesh(merge([
    move(lathe([[0.001, 0.05], [0.05, 0.05, 0.01], [0.055, 0.028, 0.004], [0.1, 0.028, 0.012], [0.1, -0.03, 0, 0.5]].reverse(), 40).rotateY(Math.PI / 2), 1.99, 0.7, 0),
    move(torus(0.066, 0.023).rotateX(0.15), 2.085, 0.7, 0),
  ]), m.polish, group)

  const cord = new THREE.Group(), charm = new THREE.Group(); cord.position.copy(PIVOT); charm.position.copy(PIVOT); group.add(cord, charm)
  const local = (x, y, z = 0) => V3(x, y, z).sub(PIVOT)
  // 繩子這一組：大圓環、束口、繩圈
  mesh(move(torus(0.1, 0.0185, 48).rotateY(0.9), 0.01, -0.055, 0), m.polish, cord)
  const top = local(2.27, 0.55), end = local(2.39, 0.36, -0.01), dir = end.clone().sub(top), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), dir.clone().normalize())
  const seat = (g) => g.applyQuaternion(q).translate(top.x, top.y, top.z), hl = dir.length()
  mesh(seat(lathe([[0.02, -0.01], [0.062, -0.01, 0.02], [0.088, 0.04, 0.02], [0.088, hl, 0.012], [0.05, hl - 0.004, 0, 0.3]].map(([r, z, ...x]) => [r, z, ...x]), 40).scale(1, 1.05, 1)), m.crimp, cord)
  mesh(merge([seat(lathe([[0.08, 0.05], [0.095, 0.05, 0.005], [0.095, 0.072, 0.005], [0.08, 0.072]], 40).scale(1, 1.05, 1)), move(torus(0.03, 0.011, 20, 8).rotateY(0.7), top.x - 0.012, top.y + 0.02, 0)]), m.polish, cord)
  const pts = [[2.352, 0.41], [2.4, 0.32], [2.475, 0.06], [2.475, -0.28], [2.42, -0.64], [2.46, -0.92], [2.63, -1.03], [2.83, -0.94], [2.925, -0.66], [2.88, -0.3], [2.74, 0.04], [2.56, 0.27], [2.425, 0.375], [2.362, 0.42]]
  const path = pts.map(([x, y], i) => local(x, y > 0.3 ? y : 0.3 + (y - 0.3) * 0.9, -0.008 + ((2.4 - x) * 0.6 + (i < 6 ? 0.03 : -0.03)) * clamp((Math.min(i, 13 - i) - 0.4) / 2)))
  const braided = mesh(rope(path, 0.057), m.strap, cord)

  // 吊飾這一組：小鍊子
  const cz = 0.05, chain = []
  for (let i = 0; i < 6; i++) chain.push(move(link().rotateY(i % 2 ? Math.PI / 2 : 0.2), 0.055, -0.175 - i * 0.05, cz))
  mesh(merge(chain), m.polish, charm)
  const hang = new THREE.Group(); hang.position.set(0.055, -0.45, cz); charm.add(hang)

  const kinds = { orange: new THREE.Group(), lemon: new THREE.Group(), star: new THREE.Group() }
  Object.values(kinds).forEach((g) => { g.visible = false; hang.add(g) })
  // 小橘子
  const R = 0.18, ball = fill(new THREE.SphereGeometry(R, cut(32, 14), cut(22, 10))), bp = ball.attributes.position
  for (let i = 0; i < bp.count; i++) { const v = V3().fromBufferAttribute(bp, i), u = v.y / R, a = Math.atan2(v.z, v.x), d = Math.exp(-((1 - u) / 0.05)); v.multiplyScalar(1 - 0.07 * d + 0.012 * d * Math.cos(a * 5)); v.y *= 0.95; bp.setXYZ(i, v.x, v.y, v.z) }
  ball.computeVertexNormals(); move(ball, 0, -R - 0.03, 0); mesh(ball, m.orange, kinds.orange)
  const stem = lathe([[0.012, 0.04], [0.014, 0, 0.004], [0.035, -0.035]].reverse(), 12).rotateX(-Math.PI / 2)
  mesh(merge([move(stem, 0, -0.03, 0), move(leaf(0.2, 0.055, 0.09).rotateZ(-1.25), 0.01, -0.03, 0.03), move(leaf(0.16, 0.048, 0.07).rotateX(0.3).rotateZ(1.2), -0.01, -0.03, 0.02)]), m.leaf, kinds.orange)
  // 檸檬片
  const r2 = 0.2, face = (s) => { const g = fill(new THREE.CircleGeometry(r2 - 0.004, cut(48, 20))); if (s < 0) g.rotateY(Math.PI); return move(g, 0, -r2 - 0.03, 0.027 * s) }
  mesh(merge([face(1), face(-1)]), m.lemonFace, kinds.lemon)
  mesh(move(lathe([[r2 - 0.012, -0.027], [r2, -0.027, 0.012], [r2 + 0.003, 0, 0.01], [r2, 0.027, 0.012], [r2 - 0.012, 0.027]], 64), 0, -r2 - 0.03, 0), m.lemonRind, kinds.lemon)
  mesh(move(torus(0.034, 0.0095, 24, 8).rotateY(Math.PI / 2), 0, -0.012, 0), m.polish, kinds.lemon)
  // 玻璃星星：切面，前後各一層
  const star = (ro, ri, t) => { const p = [], P = (i, k = 1) => { const a = Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? ri : ro) * k; return [Math.cos(a) * r, Math.sin(a) * r] }
    for (let i = 0; i < 10; i++) for (const s of [1, -1]) { const a = P(i), b = P(i + 1), c = P(i, 0.72), d = P(i + 1, 0.72), e = t * 0.55 * s
      const tri = [[...a, 0], [...b, 0], [...d, e], [...a, 0], [...d, e], [...c, e], [...c, e], [...d, e], [0, 0, t * s]]; for (let k = 0; k < 9; k += 3) p.push(...(s > 0 ? [tri[k], tri[k + 1], tri[k + 2]] : [tri[k], tri[k + 2], tri[k + 1]]).flat()) }
    return move(make(p, null, null, p.length / 3 | 0 ? Array.from({ length: p.length / 3 }, (_, i) => i) : []), 0, -ro - 0.02, 0) }
  mesh(star(0.21, 0.095, 0.075), m.starFill, kinds.star, false).renderOrder = 6
  mesh(star(0.21, 0.095, 0.075), m.starShine, kinds.star, false).renderOrder = 7
  mesh(move(torus(0.03, 0.0095, 24, 8).rotateY(Math.PI / 2), 0, -0.012, 0), m.polish, kinds.star)

  // 擺盪：世界座標裡的單擺。相機動、支點跟著動，繩子就會落後；重力永遠朝下。抓住時改成被手指拉著走
  const down = V3(0, -1, 0), pw = V3(), dl = V3(), t = V3(), inv = new THREE.Quaternion(), wq = new THREE.Quaternion(), cq = new THREE.Quaternion()
  const swing = (g, len, damp, phase) => ({ g, len, damp, phase, p: V3(), v: V3(), ready: false })
  const parts = { cord: swing(cord, 1.0, 0.85, 0), charm: swing(charm, 0.5, 0.7, 1.7) }
  const lag = V3(), lagV = V3(), plane = new THREE.Plane(), hand = V3()
  let held = null, reach = 1
  return {
    group, cord, charm, hang, bendOut: lag, geos, curve: new THREE.CatmullRomCurve3(path, false, 'centripetal'),
    setTheme(kind) { for (const k in kinds) { kinds[k].visible = k === kind; kinds[k].userData.off = k !== kind } braided.visible = kind !== 'butterfly'; braided.userData.off = !braided.visible },
    grab(name, ray, point) { held = parts[name]; plane.setFromNormalAndCoplanarPoint(ray.direction, point); hand.copy(point); pw.copy(PIVOT).applyMatrix4(group.matrixWorld); reach = Math.max(0.25, point.distanceTo(pw)) },
    pull(ray) { if (held && ray.intersectPlane(plane, t)) hand.copy(t) },
    release() { held = null },
    update(dt, time) {
      group.updateWorldMatrix(true, false); group.getWorldQuaternion(wq); inv.copy(wq).invert()
      pw.copy(PIVOT).applyMatrix4(group.matrixWorld)
      for (const k in parts) {
        const s = parts[k]
        if (!s.ready) { s.p.copy(pw).addScaledVector(down, s.len); s.ready = true }
        const steps = 3, h = Math.min(dt, 0.05) / steps
        for (let i = 0; i < steps && h > 0; i++) {
          if (s === held) { // 朝手的方向拉，留一點彈性
            t.copy(hand).sub(pw).multiplyScalar(s.len / reach).add(pw).sub(s.p); s.v.addScaledVector(t, 260 * h).multiplyScalar(Math.exp(-20 * h))
          } else {
            s.v.y -= 11 * h; s.v.x += Math.sin(time * 1.3 + s.phase) * 0.35 * h; s.v.z += Math.cos(time * 0.9 + s.phase) * 0.3 * h
            s.v.multiplyScalar(Math.exp(-s.damp * h))
          }
          s.p.addScaledVector(s.v, h)
          dl.copy(s.p).sub(pw).normalize().applyQuaternion(inv)
          // 機身座標裡的限制：不能往機身裡甩，也不能翻過頭
          const top = s === held ? 0.55 : 0.1; let wall = false, roof = false
          if (dl.x < -0.04) { dl.x = -0.04; wall = true }
          if (dl.y > top) { dl.y = top; roof = true }
          dl.normalize().applyQuaternion(wq)
          s.p.copy(pw).addScaledVector(dl, s.len); s.v.addScaledVector(dl, -s.v.dot(dl)).clampLength(0, 7)
          if (wall && s !== held) { s.v.applyQuaternion(inv); s.v.x = Math.abs(s.v.x) * 0.62; s.v.applyQuaternion(wq) } // 碰到機身就彈回來
          if (roof) s.v.multiplyScalar(0.9)
        }
        dl.copy(s.p).sub(pw).normalize().applyQuaternion(inv)
        s.g.quaternion.setFromUnitVectors(down, dl)
      }
      if (held !== parts.charm) parts.charm.v.addScaledVector(parts.cord.v, Math.min(dt, 0.05) * 2.2) // 繩子帶著吊飾晃
      // 繩圈彎曲：跟著擺動速度往反方向落後
      const c = parts.cord, d = Math.min(dt, 0.05); t.copy(c.v).applyQuaternion(inv).applyQuaternion(cq.copy(c.g.quaternion).invert()).multiplyScalar(-0.055).clampLength(0, 0.16); t.y = 0
      lagV.addScaledVector(t.sub(lag), 130 * d).multiplyScalar(Math.exp(-9 * d)); lag.addScaledVector(lagV, d)
    },
    dispose() { geos.forEach((g) => g.dispose()) },
  }
}

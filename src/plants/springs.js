// 手感。每一枝一個「彎曲向量」w（軸×角度），整根莖依位置 s 分擔角度；花果葉再各自有一個慢半拍的小彈簧。
// 推力只看「沒被推開時的位置」和指標的距離，不看目前位置：指標停住時目標是固定的，所以不會抖。
import * as THREE from 'three'
import { clamp, mix, smooth } from './util.js'

const STEP = 1 / 120
const bendAt = (s) => Math.pow(s, 1.35)
export function createSprings(theme) {
  const { branches, stem, instanced } = theme, hosts = branches.flatMap((b) => b.hosts.map((h) => ((h.branch = b), h))), V3 = THREE.Vector3
  for (const b of branches) {
    b.w = new V3(); b.v = new V3(); b.target = new V3(); b.contact = 0; b.arm = b.tip.clone().sub(b.root)
    for (const h of b.hosts) { h.show ??= 1; h.want ??= 1; h.a = new V3(); h.av = new V3(); h.ph = (h.s * 37 + h.base.x * 91 + b.phase[0]) % 6.28 }
    for (const s of b.samples) s.rest = s.h ? s.h.base.clone().add(s.off.clone().applyQuaternion(s.h.quat)) : s.base
  }
  const LENS0 = new V3(0.2, -0.04, 0.7), BODY = new THREE.Box3(new V3(-2, -1.19, -0.51), new V3(2, 1.19, 0.51)), box = new THREE.Box3(), shift = new V3(), ctr = new V3(), hitAt = new V3()
  const inv = new THREE.Matrix4(), ray = new THREE.Ray(), last = new THREE.Vector2(9, 9), sweep = new V3(), move = new V3(), right = new V3(), upv = new V3(), tmp = new V3(), near = new V3(), dir = new V3(), away = new V3(), aim = new V3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), sc = new V3()
  let touch = 0, was = false, age = 9, grand = false, trimAt = 0
  const OPEN = 1.25 // 開場時，幾秒後整叢彈一下
  const rot = (w, k, out) => { const a = w.length() * k; return a < 1e-7 ? out.identity() : out.setFromAxisAngle(tmp.copy(w).normalize(), a) }

  function push(b) { // 指標對這一枝的推力 → 目標彎曲
    let left = 1, total = 0; dir.set(0, 0, 0)
    for (const s of b.samples) {
      const t = Math.max(0, away.subVectors(s.rest, ray.origin).dot(ray.direction)); near.copy(ray.direction).multiplyScalar(t).add(ray.origin); away.subVectors(s.rest, near)
      const R = s.r + 0.22, d = away.length(), k = 1 - smooth(R * 0.25, R, d); if (k <= 0) continue
      const lever = 0.35 + 0.65 * s.s
      dir.addScaledVector(away, k * lever / R).addScaledVector(sweep, k * lever * 0.9); total += k; left *= 1 - k * lever
    }
    if (total <= 0) return 0
    dir.divideScalar(total); const l = dir.length(); if (l > 1) dir.divideScalar(l)
    dir.multiplyScalar((1 - left) * 0.62 * b.soft * touch)
    b.target.addScaledVector(aim.copy(b.arm).normalize().cross(dir), 1)
    return (1 - left) * touch
  }
  function sim(h, b, time) {
    // 整枝
    // 被碰著時變硬、變穩（推得俐落又不抖），放開才回到會晃的狀態
    const f = Math.PI * 2 * b.f * (1 + 1.1 * b.contact), k = f * f, z = 2 * mix(0.14, 0.5, b.contact) * f
    b.v.addScaledVector(tmp.subVectors(b.target, b.w), k * h).addScaledVector(b.v, -z * h); b.w.addScaledVector(b.v, h)
    const l = b.w.length(); if (l > 0.95) { b.w.multiplyScalar(0.95 / l); b.v.multiplyScalar(0.8) }
    // 枝上的東西：追著莖跑，慢半拍，所以會甩
    for (const o of b.hosts) {
      const f = Math.PI * 2 * o.f, s = bendAt(o.s)
      o.av.addScaledVector(tmp.copy(b.w).multiplyScalar(s).sub(o.a), f * f * h).addScaledVector(o.av, -2 * o.z * f * h); o.a.addScaledVector(o.av, h)
      if (o.pop || o.popV) { o.popV += (-o.pop * 420 - o.popV * 7.5) * h; o.pop += o.popV * h; if (Math.abs(o.pop) + Math.abs(o.popV) < 1e-4) o.pop = o.popV = 0 } // 被點到的彈跳
    }
  }
  function pose(time) {
    const P = stem.geometry.attributes.position, N = stem.geometry.attributes.normal, n = new V3(), p = new V3()
    for (const b of branches) {
      const age1 = Math.max(0, age - b.delay * 1.4), g = b.vine || age >= 2.2 ? 1 : 1 - Math.exp(-5.2 * age1) * Math.cos(6.5 * age1), row = b.sides + 1
      const reveal = (s) => (b.vine ? smooth(0, 1, age1 * 1.6 - s * 1.6) : g) // 藤從根部往前長出來
      const still = b.vine && age1 > 2.6 && b.shown && b.shown.equals(shift) // 藤的莖不動，長好就不用再算
      if (!still) for (let i = 0; i < b.ringS.length; i++) {
        const s = b.ringS[i], k1 = reveal(s); if (!b.vine) rot(b.w, bendAt(s), q)
        for (let k = 0; k < row; k++) {
          const j = i * row + k, o = b.offset + j
          if (b.vine) { p.copy(b.pts[j]).sub(b.ctr[i]).multiplyScalar(k1).add(b.ctr[i]).add(shift); n.copy(b.nrm[j]) }
          else { p.copy(b.pts[j]).sub(b.root).applyQuaternion(q).multiplyScalar(g).add(b.root); n.copy(b.nrm[j]).applyQuaternion(q) }
          P.setXYZ(o, p.x, p.y, p.z); N.setXYZ(o, n.x, n.y, n.z)
        }
      }
      if (b.vine && age1 > 2.6) (b.shown ??= new V3()).copy(shift)
      for (const h of b.hosts) {
        const s = bendAt(h.s), late = grand && h.bloom && !b.vine && age < 4 ? Math.max(0, age1 - 0.24) : -1, k1 = late < 0 ? reveal(h.s) : 1 - Math.exp(-5.6 * late) * Math.cos(8 * late) // 開場時花比莖慢一點才開
        if (b.vine) h.p.copy(h.base).add(shift); else { rot(b.w, s, q); h.p.copy(h.base).sub(b.root).applyQuaternion(q).multiplyScalar(g).add(b.root) }
        // 轉角＝莖端轉角＋(慢半拍的差)＋微風抖葉
        aim.copy(b.w).multiplyScalar(s * 1.35).addScaledVector(tmp.copy(h.a).addScaledVector(b.w, -s), h.lag)
        const fl = h.insts ? 0.05 : 0.018; aim.x += fl * Math.sin(time * (1.1 + h.f * 0.35) + h.ph); aim.y += fl * Math.sin(time * (0.8 + h.f * 0.3) + h.ph * 2.3)
        rot(aim, 1, q2); h.q.copy(q2).multiply(h.quat); const k = Math.max(0.001, k1 * h.show) * h.scale * (1 + h.pop)
        if (h.obj) { h.obj.position.copy(h.p); h.obj.quaternion.copy(h.q); h.obj.scale.setScalar(k) } else { m.compose(h.p, h.q, sc.setScalar(k)); for (const i of h.insts) i.setMatrixAt(h.idx, m) }
      }
    }
    P.needsUpdate = N.needsUpdate = true; for (const i of instanced) i.instanceMatrix.needsUpdate = true
  }
  function shake(k) { // 整叢一起往外晃，果實重、晃得少一點
    for (const b of branches) if (!b.vine) { dir.set(b.tip.x, b.tip.y, 0.3).normalize(); b.v.addScaledVector(aim.copy(b.arm).normalize().cross(dir), k * (b.heavy ? 0.1 : 0.15) * Math.PI * 2 * b.f) }
  }
  return {
    fade() { trimAt = 0.6 }, // 葉子數量有變：半秒內縮小或長出來
    reset(full, opening) { age = full ? 9 : 0; grand = !!opening; for (const b of branches) { b.w.set(0, 0, 0); b.v.set(0, 0, 0); b.shown = null; for (const h of b.hosts) { h.a.set(0, 0, 0); h.av.set(0, 0, 0); h.pop = h.popV = 0 } } pose(0) },
    update(dt, time, input, group) {
      dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1)
      if (grand && age < OPEN && age + dt >= OPEN) { shake(1.1); for (const h of hosts) if (h.bloom && !h.branch.vine) h.popV += h.bloom.fruit ? 1.2 : 2.6 }
      age += dt
      if (trimAt > 0) { for (const h of hosts) if (h.show !== h.want) h.show = clamp(h.show + (h.want > h.show ? dt : -dt) * 2.2); if ((trimAt -= dt) <= 0) { for (const h of hosts) h.show = h.want; theme.trim() } }
      shift.copy(LENS0).sub(group.position) // 鏡頭伸縮時整叢花跟著走，藤要留在機身上
      inv.copy(group.matrixWorld).invert(); ray.copy(input.ray).applyMatrix4(inv)
      // 掃過的方向：只在真的移動時更新，停住就保留，不會因為微小抖動亂跳
      if (input.on) {
        if (was) {
          const dx = input.ndc.x - last.x, dy = input.ndc.y - last.y, sp = Math.hypot(dx * 1.6, dy)
          if (sp > 0.0015) {
            right.set(0, 1, 0).transformDirection(inv); right.cross(ray.direction).negate().normalize(); upv.crossVectors(right, ray.direction).normalize()
            move.copy(right).multiplyScalar(dx * 1.6).addScaledVector(upv, dy).normalize(); sweep.lerp(move, clamp(sp * 14, 0.05, 0.6))
          }
        } else sweep.set(0, 0, 0)
        last.copy(input.ndc)
      }
      was = input.on; touch += ((input.on ? 1 : 0) - touch) * (1 - Math.exp(-dt * 14))
      for (const b of branches) {
        const [p1, p2, p3] = b.phase, a = 0.07 / b.arm.length() * (b.heavy ? 0.75 : 1), sl = 0.55 + b.f * 0.35
        b.target.set(a * (Math.sin(time * sl + p1) * 0.7 + Math.sin(time * sl * 1.83 + p2) * 0.4), a * (Math.sin(time * sl * 0.87 + p3) + 0.35 * Math.sin(time * sl * 2.1 + p1)), a * 0.4 * Math.sin(time * sl * 0.6 + p2))
        const hit = touch > 0.001 ? push(b) : 0; b.contact += (hit - b.contact) * (1 - Math.exp(-dt * 25))
        const n = Math.max(1, Math.ceil(dt / STEP - 1e-6)); if (dt > 0) for (let i = 0; i < n; i++) sim(dt / n, b, time)
      }
      pose(time)
    },
    // 點花：找最靠近觀眾、沒被機身擋住的那一朵
    tap(worldRay, group) {
      const r = ray.copy(worldRay).applyMatrix4(inv.copy(group.matrixWorld).invert()); let best = null, bestD = Infinity
      box.copy(BODY).translate(tmp.copy(group.position).negate()); const wall = r.intersectBox(box, hitAt) ? hitAt.distanceTo(r.origin) : Infinity
      for (const h of hosts) {
        if (!h.bloom || h.insts && !h.idx && h.idx !== 0) continue
        ctr.set(0, 0, h.bloom.off * h.scale).applyQuaternion(h.q).add(h.p); const t = ctr.clone().sub(r.origin).dot(r.direction), miss = r.distanceToPoint(ctr)
        if (t > 0 && t < wall + 0.12 && miss < h.bloom.r + 0.03 && t - h.bloom.r * 0.5 + miss * 0.8 < bestD) { best = h; bestD = t - h.bloom.r * 0.5 + miss * 0.8 }
      }
      if (!best) return null
      const b = best.branch, fruit = best.bloom.fruit; dir.copy(r.direction)
      ctr.set(0, 0, best.bloom.off * best.scale).applyQuaternion(best.q).add(best.p)
      right.set(0, 1, 0).transformDirection(inv).cross(r.direction).normalize() // 往畫面旁邊推，才看得出晃
      dir.multiplyScalar(0.5).addScaledVector(right, away.subVectors(ctr, r.origin).dot(right) > away.copy(r.direction).multiplyScalar(ctr.clone().sub(r.origin).dot(r.direction)).dot(right) ? 1 : -1).normalize()
      best.popV = fruit ? 2.4 : 6.5
      best.av.addScaledVector(aim.set(0, 0, 1).applyQuaternion(best.q).cross(dir), fruit ? 5 : 4)
      if (!b.vine) b.v.addScaledVector(aim.copy(b.arm).normalize().cross(dir), (fruit ? 0.42 : 0.16) * Math.PI * 2 * b.f)
      return { host: best, at: ctr.clone().applyMatrix4(group.matrixWorld) }
    },
    // 印出明信片時：挑 8 朵大一點的花（同一枝不重複），從鏡頭中心往外推一把。回傳要掉花瓣的位置和往外的方向（世界座標）
    burst(group) {
      const used = new Set(), out = []
      for (const h of hosts.filter((h) => h.bloom && !h.bloom.fruit && !h.bloom.bud && !h.branch.vine).sort((a, b) => b.bloom.r * b.scale - a.bloom.r * a.scale)) {
        if (out.length === 8 || used.has(h.branch)) continue
        used.add(h.branch); h.popV = 4.5
        const at = new V3(0, 0, h.bloom.off * h.scale).applyQuaternion(h.q).add(h.p), way = new V3(at.x, at.y, 0.45).normalize()
        out.push({ at: at.applyMatrix4(group.matrixWorld), way: way.transformDirection(group.matrixWorld), bloom: h.bloom })
      }
      shake(1)
      return out
    },
    debug: () => branches.map((b) => b.w.toArray().map((x) => +x.toFixed(4))),
  }
}

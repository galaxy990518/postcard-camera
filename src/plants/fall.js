// 掉落的花瓣：一個實例化網格重複使用，最多 48 片，多的會取代最早那片。用世界座標，轉相機時花瓣照樣往下飄
import * as THREE from 'three'
import { petal } from './species.js'
import { translucent } from './materials.js'
import { rng, smooth } from './util.js'

const MAX = 48, LIFE = 4.6
export function createFall(group, kit) { // kit：{ geos, mat, colors }，沒給就是真花的花瓣
  const geos = kit?.geos ?? [petal({ L: 1, width: (v) => 0.12 + 0.4 * Math.pow(Math.sin(Math.min(1, v * 1.1) * Math.PI * 0.54), 1.2), tip: 0.3, a0: 1.1, a1: 2.1, cup: 0.9, ruffle: 0.05, freq: 7, n: 7, thick: 0.03, ao: 0.7 }, 5)]
  if (!kit) geos[0].translate(-0.5, 0, 0)
  const mat = kit?.mat ?? translucent(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, specularIntensity: 0.35, side: THREE.DoubleSide }), 1.2, '#ffffff', 0.4, 0.8, 1.1)
  const N = geos.length, meshes = geos.map((geo) => { const mesh = new THREE.InstancedMesh(geo, mat, MAX / N); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; group.add(mesh); return mesh }), put = (i, m) => meshes[i % N].setMatrixAt(Math.floor(i / N), m)
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), white = new THREE.Color('#fff'); for (let i = 0; i < MAX; i++) { put(i, zero); meshes[i % N].setColorAt(Math.floor(i / N), white) }
  const R = rng(404), list = Array.from({ length: MAX }, () => ({ t: LIFE, p: new THREE.Vector3(), v: new THREE.Vector3(), e: new THREE.Euler(), w: new THREE.Vector3(), size: 0, ph: 0 }))
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), at = new THREE.Vector3(), c = new THREE.Color()
  let next = 0
  return {
    drop(pos, { color, petals, r }, way) { // way：往哪個方向散開（沒給就四面八方）
      for (let i = 0; i < petals; i++) {
        const o = list[next], a = R() * Math.PI * 2; kit ? c.set(i % 2 ? color : kit.colors[Math.floor(R() * kit.colors.length)]) : c.set(color).multiplyScalar(R.range(0.85, 1.1)); meshes[next % N].setColorAt(Math.floor(next / N), c); next = (next + 1) % MAX
        o.t = -i * 0.05; o.size = Math.min(0.27, Math.max(0.1, r * 0.55)) * R.range(0.8, 1.15); o.ph = R() * 7
        o.p.copy(pos).add(at.set(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0.2 + r * 0.6)); o.v.set(Math.cos(a) * R.range(0.4, 0.9), R.range(0.5, 1.2), R.range(0.6, 1.3))
        if (way) { o.v.multiplyScalar(0.55).addScaledVector(way, R.range(2.4, 4.4)); o.v.y += 1.3; o.size = Math.max(o.size, R.range(0.15, 0.21)) }
        o.e.set(R() * 6, R() * 6, R() * 6); o.w.set(R.range(-2.4, 2.4), R.range(-2.4, 2.4), R.range(-1.6, 1.6))
      }
      for (const mesh of meshes) { mesh.instanceColor.needsUpdate = true; mesh.visible = true }
    },
    alive: () => list.filter((o) => o.t < LIFE).length,
    update(dt) {
      if (!meshes[0].visible) return
      for (const mesh of meshes) { mesh.matrix.copy(group.matrixWorld).invert(); mesh.matrixWorldNeedsUpdate = true }
      let alive = false
      list.forEach((o, i) => {
        if (o.t >= LIFE) return
        o.t += dt; alive = true
        if (o.t < 0) return put(i, zero)
        const drag = 1 - Math.exp(-dt * 2.6); o.v.x -= o.v.x * drag; o.v.z -= o.v.z * drag; o.v.y += (-0.62 - o.v.y) * drag // 很快變成等速飄落
        const sway = Math.sin(o.t * 2.3 + o.ph); o.p.addScaledVector(o.v, dt); o.p.x += Math.cos(o.t * 2.3 + o.ph) * 0.42 * dt; o.p.y += Math.abs(sway) * 0.16 * dt
        o.e.x += o.w.x * dt; o.e.y += o.w.y * dt; o.e.z += o.w.z * dt + sway * dt
        const k = o.size * smooth(0, 0.18, o.t) * smooth(LIFE, LIFE - 0.9, o.t)
        put(i, k > 1e-4 ? m.compose(o.p, q.setFromEuler(o.e), s.setScalar(k)) : zero)
      })
      for (const mesh of meshes) { mesh.instanceMatrix.needsUpdate = true; if (!alive) mesh.visible = false }
    },
    dispose() { for (const mesh of meshes) { mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose() } mat.dispose() },
  }
}

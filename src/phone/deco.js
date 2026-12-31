import * as THREE from 'three'
import { geometry } from './deco/shapes.js'
import { finish, shadow, glint } from './deco/finish.js'

const MAX = 80
const gems = ['#dceeff', '#ff187c', '#13ccff', '#9042ff', '#ff8a00']
const resin = ['#fc308d', '#0085ff', '#00d4a9', '#973cff', '#ff7100']
export const kinds = {
  small: ['小圓鑽', 'round', .036, gems],
  round: ['中圓鑽', 'round', .058, gems],
  large: ['大圓鑽', 'round', .085, gems],
  star: ['星星鑽', 'star', .145, gems],
  butterfly: ['蝴蝶', 'butterfly', .222, gems],
  heart: ['愛心鑽', 'heart', .132, gems],
  stud: ['銀鉚釘', 'stud', .042, ['#ebf1ff','#ffb8cf','#98cfff','#ffdf9a']],
  planet: ['星球貼', 'planet', .177, resin],
  bolt: ['閃電貼', 'bolt', .178, resin],
  flower: ['花朵貼', 'flower', .166, resin],
}
const z = new THREE.Vector3(0, 0, 1)
const twist = new THREE.Quaternion()
const tint = new THREE.Color()

// add('star', x, y, 弧度, 色號) 或 add('star:2', x, y, 弧度)。add、hitTest 回傳 id 或 null。
// save/load 只讀寫當前手機的陣列。若重建模型，attach(model, 'a') 可沿用該機的排法。
export function createDeco({ renderer } = {}) {
  const group = new THREE.Group()
  group.name = 'phone-deco'
  group.renderOrder = 6
  const batches = new Map(), bodies = [], caster = new THREE.Raycaster()
  const slots = new Map(), anonymous = new WeakMap()
  let model, pieces = [], serial = 0, disposed = false
  let quality = renderer?.capabilities?.precision === 'lowp' ? 'low' : 'high'

  function batch(name, geo, material, order) {
    const mesh = new THREE.InstancedMesh(geo, material, MAX)
    mesh.name = name
    mesh.renderOrder = order
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.count = 0
    mesh.visible = false
    mesh.userData.ids = []
    group.add(mesh)
    batches.set(name, mesh)
    return mesh
  }
  const shade = batch('shadow', new THREE.PlaneGeometry(2,2), shadow(), 5)
  const shine = batch('glint', new THREE.PlaneGeometry(2,2), glint(), 7)
  shade.raycast = shine.raycast = () => {}
  function body(shape) {
    if (!batches.has(shape)) bodies.push(batch(shape, geometry(shape), finish(shape), 6))
    return batches.get(shape)
  }

  // 先檢查中心，再沿切平面的半徑取樣。大貼紙不能跨過螢幕、鏡頭或機殼邊緣。
  function place({ kind, x, y, rotation, color, id }) {
    if (!model || !Object.hasOwn(kinds, kind) || ![x,y,rotation].every(Number.isFinite)) return null
    const [, shape, size, palette] = kinds[kind]
    if (!Number.isInteger(color) || !palette[color]) return null
    const surface = model.surface(x, y)
    if (!surface) return null
    const { position, normal } = surface
    const q = new THREE.Quaternion().setFromUnitVectors(z, normal).multiply(twist.setFromAxisAngle(z, rotation))
    const delta = new THREE.Vector3()
    const steps = size > .09 ? 20 : 10
    for (let i = 0; i < steps; i++) {
      const a = i * 2 * Math.PI / steps
      delta.set(size*Math.cos(a), size*Math.sin(a)*(shape === 'bolt' ? .73 : 1), 0).applyQuaternion(q)
      if (!model.surface(x + delta.x, y + delta.y)) return null
      if (size > .09 && !model.surface(x + delta.x*.55, y + delta.y*.55)) return null
    }
    return { kind, x, y, rotation, color, id, position, normal, q }
  }

  const dummy = new THREE.Object3D()
  function stamp(mesh, piece, size, lift) {
    dummy.position.copy(piece.position).addScaledVector(piece.normal, lift)
    dummy.quaternion.copy(piece.q)
    dummy.scale.setScalar(size)
    dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count, dummy.matrix)
    mesh.userData.ids[mesh.count++] = piece.id
  }
  function sync() {
    for (const mesh of batches.values()) mesh.count = 0
    for (const p of pieces) {
      const [,shape,size,palette] = kinds[p.kind], mesh = body(shape)
      mesh.setColorAt(mesh.count, tint.set(palette[p.color]))
      stamp(mesh, p, size, .003)
      const narrow = shape === 'star' || shape === 'butterfly' || shape === 'bolt'
      stamp(shade, p, size * (narrow ? 1.04 : 1.32), .005)
      if (palette === gems) stamp(shine, p, size, .003)
    }
    for (const mesh of batches.values()) {
      mesh.visible = mesh.count > 0 && (mesh !== shine || quality !== 'low')
      if (!mesh.visible) continue
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }

  function detach() {
    group.removeFromParent()
    model = null
    pieces = []
  }

  function attach(next, id = next?.modelId ?? next?.id) {
    if (disposed || !next?.lid || typeof next.surface !== 'function') return false
    detach()
    model = next
    const store = id == null ? anonymous : slots
    const key = id ?? next
    pieces = (store.get(key) ?? []).map(place).filter(Boolean)
    store.set(key, pieces)
    model.lid.add(group)
    sync()
    return true
  }

  function add(kind, x, y, rotation = 0, color = 0) {
    if (pieces.length >= MAX || typeof kind !== 'string') return null
    const [name, variant] = kind.split(':')
    const p = place({ kind: name, x, y, rotation, color: variant === undefined ? color : Number(variant), id: serial + 1 })
    if (!p) return null
    pieces.push(p)
    serial++
    sync()
    return p.id
  }

  function edit(id, changes) {
    const i = pieces.findIndex(p => p.id === id)
    if (i < 0) return false
    const p = place({ ...pieces[i], ...changes })
    if (!p) return false
    pieces[i] = p
    sync()
    return true
  }

  function hitTest(ray) {
    if (!model || !pieces.length) return null
    group.updateWorldMatrix(true, true)
    caster.ray.copy(ray.ray ?? ray)
    const hit = caster.intersectObjects(bodies, false)[0]
    if (!hit) return null
    const id = hit.object.userData.ids[hit.instanceId]
    const normal = pieces.find(p => p.id === id).normal.clone().transformDirection(group.matrixWorld)
    return normal.dot(caster.ray.direction) < 0 ? id : null
  }

  // 透明罩不一定參與模型的 raycast。把世界射線轉回 lid，在 surface 上迭代求交。
  function project(ray) {
    if (!model) return null
    group.updateWorldMatrix(true, false)
    const local = (ray.ray ?? ray).clone().applyMatrix4(group.matrixWorld.clone().invert())
    if (local.direction.z >= -.05) return null
    const point = new THREE.Vector3()
    for (const height of [.4, .3, .2, .1]) {
      let t = (height - local.origin.z) / local.direction.z
      for (let i = 0; i < 7 && t >= 0; i++) {
        local.at(t, point)
        const s = model.surface(point.x, point.y)
        if (!s) break
        const slope = local.direction.dot(s.normal)
        if (slope >= -.04) break
        const step = point.sub(s.position).dot(s.normal) / slope
        if (Math.abs(step) < .0001) return s.position
        t -= step
      }
    }
    return null
  }

  function remove(id) {
    const i = pieces.findIndex(p => p.id === id)
    if (i < 0) return false
    pieces.splice(i, 1)
    sync()
    return true
  }
  function save() {
    return pieces.map(({ id, kind, x, y, rotation, color }) => ({ id, kind, x, y, rotation, color }))
  }
  function load(data) {
    if (!model || !Array.isArray(data)) return false
    const ids = new Set(), loaded = []
    for (const raw of data) {
      if (loaded.length >= MAX) break
      if (!raw || typeof raw.kind !== 'string') continue
      const p = place({ color: 0, rotation: 0, ...raw })
      if (!p) continue
      if (!Number.isSafeInteger(p.id) || p.id < 1 || p.id > 1e12 || ids.has(p.id)) p.id = ++serial
      serial = Math.max(serial, p.id)
      ids.add(p.id)
      loaded.push(p)
    }
    pieces.splice(0, pieces.length, ...loaded)
    sync()
    return true
  }
  function setQuality(q) {
    if (!['low','mid','high'].includes(q) || disposed) return
    quality = q
    sync()
  }
  function dispose() {
    if (disposed) return
    disposed = true
    detach()
    slots.clear()
    for (const m of batches.values()) {
      m.material.uniforms.art?.value.dispose()
      m.geometry.dispose()
      m.material.dispose()
      m.dispose()
    }
    group.clear()
    batches.clear()
    bodies.length = 0
  }
  return {
    attach, detach, add, hitTest, project, remove, save, load, setQuality, dispose,
    move: (id,x,y) => edit(id, { x,y }),
    rotate: (id,rotation) => edit(id, { rotation }),
    recolor: (id,color) => edit(id, { color }),
    clear: () => load([]),
    update(time) { shine.material.uniforms.time.value = time },
  }
}

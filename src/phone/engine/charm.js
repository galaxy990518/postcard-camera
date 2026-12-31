import * as THREE from 'three'
import { gel } from '../../y2k/materials.js'
import { charms, chains } from '../charms/index.js'
import { jewel, release } from '../charms/jewels.js'
import { strand } from '../charms/chain.js'
export { charms, chains, thumb } from '../charms/index.js'

const V = THREE.Vector3, UP = new V(0, 1, 0)
const STEP = 1 / 120, PITCH = 0.08, EYE = 0.18
const designs = {
  a: { color: '#0083ff', links: 16, points: 4 },
  b: { color: '#ff810a', links: 10, points: 0 },
  c: { color: '#ff1586', links: 17, points: 5 },
}

// 冰晶、水滴、星星。打孔穿環，外圈倒角吃棚燈，銀芯埋在透明片裡。
function pendant(design, quality, envMap, silver) {
  const { color, points } = design
  const shape = new THREE.Shape(), detail = { high: 3, mid: 2, low: 1 }[quality]
  const n = (points || 4) * (6 + 2 * detail)
  for (let i = 0; i < n; i++) {
    const t = i / n * Math.PI * 2, s = Math.sin(t), c = Math.cos(t)
    const r = points ? (points === 4 ? 0.107 : 0.132) + 0.123 * (0.5 + 0.5 * Math.cos(points * t)) ** 1.6 : 0.23
    const x = r * s * (points ? 1 : 0.77 - c * 0.29), y = r * c
    if (i) shape.lineTo(x, y)
    else shape.moveTo(x, y)
  }
  shape.closePath()
  const core = new THREE.ShapeGeometry(shape).scale(0.57, 0.57, 1)
  const hole = new THREE.Path()
  hole.absarc(0, EYE, 0.05, 0, 2 * Math.PI, true)
  shape.holes.push(hole)
  const shell = new THREE.ExtrudeGeometry(shape, {
    depth: 0.04, bevelThickness: 0.034, bevelSize: 0.022, bevelSegments: detail, curveSegments: 3 * detail,
  }).translate(0, 0, -0.02)
  const tint = gel(color, { alpha: 0.6, glow: 0.72, deep: 0.44 })
  tint.envMap = envMap
  tint.depthWrite = false
  tint.side = THREE.DoubleSide
  const chip = new THREE.Mesh(shell, tint)
  chip.renderOrder = 5
  const foil = silver.clone()
  foil.side = THREE.DoubleSide
  foil.roughness = 0.26
  foil.emissive.set(color).multiplyScalar(0.28)
  chip.add(new THREE.Mesh(core, foil))
  return chip
}

export function createCharm(model, id, quality) {
  const { hook } = model, design = designs[id], side = Math.sign(hook.position.x) || 1
  const n = design.links, end = n + 1, group = new THREE.Group()
  group.name = 'charm'
  group.position.copy(hook.position)
  let envMap = null
  model.group.traverse(o => { envMap ??= o.material?.envMap })
  hook.parent.add(group)
  const silver = new THREE.MeshStandardMaterial({ envMap, color: '#e4edff', roughness: 0.17, metalness: 0.92, envMapIntensity: 1.25 })
  const [radial, tubular] = { high: [6, 14], mid: [5, 10], low: [4, 8] }[quality]
  const link = new THREE.TorusGeometry(0.039, 0.011, radial, tubular).scale(0.78, 1.35, 1)
  const chain = new THREE.InstancedMesh(link, silver, n)
  chain.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  chain.frustumCulled = false
  const original = pendant(design, quality, envMap, silver)
  original.name = 'pendant'
  let chip = original, custom = null, current = {}, reachEnd = EYE + 0.1
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.063, 0.012, radial, tubular * 2), silver)
  ring.position.y = EYE + 0.047
  ring.rotation.y = Math.PI / 2
  chip.add(ring)
  group.add(chain, chip)

  function setDesign(spec) {
    const entry=charms.find(c=>c.id===spec?.pendant)
    const style=chains.find(c=>c.id===spec?.chain)?.id ?? 'silver'
    const color=/^#[a-f0-9]{6}$/i.test(spec?.color) ? spec.color : entry?.colors[0] ?? design.color
    const photo=entry?.id.startsWith('photo-') ? spec.photo : null
    if(entry?.id!==current.id || color!==current.color || photo!==current.photo) {
      const next=entry ? jewel(entry.id,color,photo,quality,silver) : original
      if(next!==chip) {
        next.name='pendant'
        next.position.copy(chip.position)
        next.quaternion.copy(chip.quaternion)
        if(chip===original)original.removeFromParent()
        else release(chip,silver)
        chip=next
        group.add(chip)
      }
      const length=entry ? .34 : EYE + .1
      // 原廠壓克力片與公仔的扣環高度不同，切換當幀就把末端對正，不施加額外速度。
      if(length!==reachEnd) {
        delta.subVectors(p[end],p[n]).normalize().multiplyScalar(length-reachEnd)
        p[end].add(delta)
        prev[end].add(delta)
        reachEnd=length
      }
    } else if(photo)chip.traverse(o=>{ if(o.material?.map)o.material.map.needsUpdate=true })
    if(style!==current.style || color!==current.color) {
      if(custom)release(custom.root,silver)
      custom=style==='silver' ? null : strand(style,color,n,silver)
      chain.visible=!custom
      if(custom)group.add(custom.root)
    }
    current={id:entry?.id,style,color,photo}
    update(0,true)
  }

  // 在掛環座標系算，縮放時鍊長跟著變。重力固定朝世界下方，掛環移動時鍊子稍微落後。
  const p = [new V()]
  for (let i = 1; i <= end; i++) {
    const a = 0.64 * Math.exp(-i / 5) + 0.12
    p.push(p[i - 1].clone().addScaledVector(new V(side * Math.sin(a), -Math.cos(a), 0), i === end ? EYE + 0.1 : PITCH))
  }
  const prev = p.map(v => v.clone()), delta = new V(), local = new V(), down = new V()
  const axis = new THREE.Quaternion(), twist = new THREE.Quaternion(), matrix = new THREE.Matrix4()
  const inv = new THREE.Matrix4(), anchor = new V(), last = new V(), one = new V(1, 1, 1)
  const rotation = new THREE.Quaternion(), prior = new THREE.Quaternion(), relative = new THREE.Quaternion()
  const lag = new V()
  const plane = new THREE.Plane(), hand = new V(), target = new V(), offset = new V()
  let held = 0, first = true, carry = 0

  function simulate() {
    for (let i = 1; i <= end; i++) {
      delta.subVectors(p[i], prev[i]).multiplyScalar(0.987).clampLength(0, 0.055)
      prev[i].copy(p[i])
      p[i].add(delta).addScaledVector(down, 12 * STEP * STEP)
    }
    if (held) p[held].lerp(target, 0.42)
    for (let pass = 0; pass < 12; pass++) {
      for (let i = end; i > 0; i--) {
        delta.subVectors(p[i], p[i - 1])
        const d = delta.length() || 1e-6, len = i === end ? reachEnd : PITCH
        delta.multiplyScalar((d - len) / d)
        const share = i === 1 ? 0 : i === end ? 0.7 : 0.5
        p[i].addScaledVector(delta, share - 1)
        p[i - 1].addScaledVector(delta, share)
      }
      // 側緣留出鍊環和吊墜的半徑，靠近固定端留一段弧度。
      for (let i = 1; i <= end; i++) {
        const clearance = i === end ? 0.31 : Math.min(i * 0.043, 0.13)
        if (p[i].x * side < clearance) p[i].x = side * clearance
      }
    }
  }

  function update(dt, turning) {
    group.updateWorldMatrix(true, false)
    inv.copy(group.matrixWorld).invert()
    down.set(0, -1, 0).transformDirection(inv)
    group.matrixWorld.decompose(anchor, rotation, one)
    one.set(1, 1, 1)
    if (!first && dt && !turning) {
      // 手機轉向時，吊墜先留在原本的世界方向。限制跳幀帶來的單次位移。
      relative.copy(rotation).invert().multiply(prior)
      lag.copy(last).applyMatrix4(inv).clampLength(0, 0.1)
      for (let i = 1; i <= end; i++) {
        delta.copy(p[i]).applyQuaternion(relative).sub(p[i]).clampLength(0, 0.09).addScaledVector(lag, i / end)
        p[i].add(delta)
        prev[i].add(delta)
      }
    }
    first = false
    last.copy(anchor)
    prior.copy(rotation)
    if (held) {
      const reach = held <= n ? held * PITCH : n * PITCH + reachEnd
      target.copy(hand).add(offset).applyMatrix4(inv).clampLength(0, reach)
      target.x = side * Math.max(0, side * target.x)
    }
    carry += Math.min(dt, 0.1)
    while (carry >= STEP) { simulate(); carry -= STEP }
    for (let i = 0; i < n; i++) {
      delta.subVectors(p[i], p[i + 1])
      one.y = delta.length() / PITCH
      const angle=custom ? .24*Math.sin(i*.6) : i % 2 ? -0.86 : 0.71
      axis.setFromUnitVectors(UP, delta.normalize()).multiply(twist.setFromAxisAngle(UP, angle))
      local.lerpVectors(p[i], p[i + 1], 0.5)
      matrix.compose(local, axis, one)
      if(custom)custom.place(i,matrix)
      else chain.setMatrixAt(i,matrix)
    }
    chain.instanceMatrix.needsUpdate = true
    chip.position.copy(p[end])
    chip.quaternion.setFromUnitVectors(UP, delta.subVectors(p[n], p[end]).normalize())
    chip.rotateY((id === 'b' ? -1 : 1) * 0.28 + Math.sin(p[end].z) * 0.28)
  }

  return {
    update, setDesign,
    kick(amount) {
      for (let i = 1; i <= end; i++) {
        prev[i].x -= side * Math.abs(amount) * i / end
        prev[i].z -= amount * 0.85 * i / end
      }
    },
    hit(ray) {
      const scale = group.matrixWorld.getMaxScaleOnAxis()
      let best = null
      for (let i = 1; i <= end; i++) {
        local.copy(p[i]).applyMatrix4(group.matrixWorld)
        const depth = delta.subVectors(local, ray.origin).dot(ray.direction)
        const d = ray.distanceToPoint(local) / scale
        if (depth > 0 && d < (i === end ? 0.37 : 0.16) && (!best || d < best.d)) best = { index: i, distance: depth, d }
      }
      return best
    },
    grab(index, ray) {
      held = index
      local.copy(p[held]).applyMatrix4(group.matrixWorld)
      plane.setFromNormalAndCoplanarPoint(ray.direction, local)
      ray.intersectPlane(plane, hand)
      offset.subVectors(local, hand)
    },
    pull(ray) { if (held) ray.intersectPlane(plane, hand) },
    release() { held = 0 },
    dispose() {
      if(chip!==original)release(original,silver)
      release(group,silver)
      current={}
      silver.dispose()
    },
  }
}

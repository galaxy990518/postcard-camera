import * as THREE from 'three'

const V = THREE.Vector3

// 先用真模型辨認直接命中。只有鍵縫與輪廓外的觸控才需要額外找最近的零件。
export function createTargets(model) {
  const { keys, screens } = model
  const caster = new THREE.Raycaster(), parts = [], antennas = []
  const local = new V(), normal = new V(), a = new V(), b = new V()
  model.group.traverse(mesh => {
    if (!mesh.isMesh || !mesh.userData.part) return
    const original = mesh.userData.hitGeometry
    if (original) {
      const proxy = new THREE.Mesh(original, mesh.material)
      proxy.matrixWorld = mesh.matrixWorld
      proxy.userData.part = mesh.userData.part
      parts.push(proxy)
    } else parts.push(mesh)
    const g = mesh.geometry
    if (!g.boundingBox) g.computeBoundingBox()
    if (mesh.userData.part !== 'antenna') return
    // 天線有的頂點已偏移，有的由父節點定位。從每段實際外框取中心軸。
    const box = g.boundingBox, mid = box.getCenter(new V()), size = box.getSize(new V())
    const radius = Math.max(size.x, size.z) / 2, length = Math.max(0, size.y / 2 - radius)
    antennas.push({ mesh, radius, start: mid.clone().setY(mid.y - length), end: mid.clone().setY(mid.y + length) })
  })

  const centers = Object.entries(keys).map(([name, { object, tilt }]) => {
    const [x, y] = tilt ?? [0, 0]
    return { name: 'key:' + name, object, offset: new V(x * 0.21, y * 0.17, 0.055) }
  })

  function nearestKey(ray, reach) {
    // 射線到鍵心的垂距是以世界單位量的畫面距離。背面不吸附。
    normal.set(0, 0, 1).transformDirection(keys.ok.object.matrixWorld)
    if (normal.dot(ray.direction) >= -0.1) return null
    let best = reach * reach, result = null
    for (const { name, object, offset } of centers) {
      local.copy(offset).applyMatrix4(object.matrixWorld)
      const d = ray.distanceSqToPoint(local)
      if (d <= best) { best = d; result = name }
    }
    return result
  }

  function nearAntenna(ray, limit) {
    let best = null
    for (const { mesh, start, end, radius } of antennas) {
      const world = mesh.matrixWorld, scale = world.getMaxScaleOnAxis()
      a.copy(start).applyMatrix4(world)
      b.copy(end).applyMatrix4(world)
      const d = ray.distanceSqToSegment(a, b, local)
      if (d > ((radius + 0.105) * scale) ** 2) continue
      const distance = local.distanceTo(ray.origin)
      if (distance - radius * scale > limit || best && d >= best.d) continue
      best = { name: 'antenna', distance, point: local.clone(), d }
    }
    return best
  }

  function pick(ray) {
    caster.ray.copy(ray)
    const [hit] = caster.intersectObjects(parts, false)
    if (!hit) return nearAntenna(ray, Infinity)
    let name = hit.object.userData.part
    if (name === 'key:nav') {
      const { x, y } = keys.up.object.worldToLocal(local.copy(hit.point))
      name = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'key:right' : 'key:left') : (y > 0 ? 'key:up' : 'key:down')
    }
    if (name === 'base' || name === 'lid') {
      const tip = nearAntenna(ray, hit.distance)
      if (tip) return tip
    }
    return { name, distance: hit.distance, point: hit.point }
  }

  function screenAt(ray, openness) {
    const slot = openness >= 0.5 ? 'main' : 'outer'
    // 直接取 LCD 三角形的 UV，透明視窗與玻璃層不參與計算。
    const mesh = screens[slot].mesh
    mesh.updateWorldMatrix(true, false)
    caster.ray.copy(ray)
    const [hit] = caster.intersectObject(mesh, false)
    if (!hit?.uv) return null
    return { slot, u: hit.uv.x, v: 1 - hit.uv.y }
  }

  return { pick, screenAt, nearestKey }
}

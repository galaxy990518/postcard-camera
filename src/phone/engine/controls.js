import * as THREE from 'three'

const { clamp } = THREE.MathUtils

// 同一個十字盤只記一份原點。按鍵、側鍵和天線的軸都是零件自身座標。
export function createControls(model, extension, tiltAngle) {
  const parts = [], switches = new Map(), caster = new THREE.Raycaster()
  model.group.traverse(o => { if (o.isMesh && o.userData.part) parts.push(o) })
  const { keys, antenna, button } = model
  for (const { object } of [...Object.values(keys), button]) {
    if (!switches.has(object)) switches.set(object, {
      position: object.position.clone(), rotation: object.quaternion.clone(), depth: 0, speed: 0, hold: 0,
    })
  }
  let pressed = null, pull = null
  const origin = antenna.object.position.clone(), axis = new THREE.Vector3(), point = new THREE.Vector3()
  const plane = new THREE.Plane(), local = new THREE.Vector3()
  function pick(ray) {
    caster.ray.copy(ray)
    const [hit] = caster.intersectObjects(parts, false)
    if (!hit) return null
    let name = hit.object.userData.part
    if (name === 'key:nav') {
      const { x, y } = keys.up.object.worldToLocal(local.copy(hit.point))
      name = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'key:right' : 'key:left') : (y > 0 ? 'key:up' : 'key:down')
    }
    return { name, distance: hit.distance, point: hit.point }
  }

  function push(name) {
    const key = name === 'button' ? button : keys[name]
    if (!key?.object) return false
    pressed = switches.get(key.object)
    pressed.key = key
    pressed.hold = 0.065 // 快點一下，即使在兩幀之間放開也壓得到底
    return true
  }

  function update(dt) {
    const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps
    for (const [object, s] of switches) {
      if (!s.key) continue
      for (let i = 0; i < steps; i++) {
        const down = s === pressed || s.hold > 0
        s.hold -= h
        s.speed += (Number(down) - s.depth) * 1650 * h
        s.speed *= Math.exp(-(down ? 50 : 26) * h)
        s.depth += s.speed * h
      }
      object.position.copy(s.position)
      object.quaternion.copy(s.rotation)
      if (s !== pressed && s.hold <= 0 && Math.abs(s.depth) + Math.abs(s.speed) < 0.001) {
        s.key = null
        s.speed = s.depth = 0
        continue
      }
      const k = clamp(s.depth, -0.2, 1.05)
      if (s.key === button) object.translateOnAxis(button.axis, k * button.travel)
      else object.translateZ(-k * s.key.travel)
      if (s.key.tilt) {
        const [x, y] = s.key.tilt
        object.rotateX(-y * tiltAngle * k)
        object.rotateY(x * tiltAngle * k)
      }
    }
    for (let i = 0; i < steps; i++) {
      extension.speed += (extension.goal - extension.value) * 220 * h
      extension.speed *= Math.exp(-16 * h)
      extension.value += extension.speed * h
    }
    antenna.object.position.copy(origin)
    antenna.object.translateY(antenna.travel * clamp(extension.value, 0, 1))
  }

  return {
    pick, push, update,
    grab(ray, start) {
      // 投影到按下時的視平面，轉過手機後仍能沿實際天線方向拉。
      plane.setFromNormalAndCoplanarPoint(ray.direction, start)
      axis.set(0, antenna.travel, 0).applyMatrix3(new THREE.Matrix3().setFromMatrix4(antenna.object.matrixWorld))
      axis.projectOnPlane(plane.normal)
      pull = { start, goal: extension.goal, moved: 0 }
    },
    drag(ray, dx, dy) {
      if (!pull) return
      let amount = dy * 3.2
      if (ray?.intersectPlane(plane, point) && axis.lengthSq() > 0.002) {
        const shift = point.sub(pull.start).dot(axis) / axis.lengthSq()
        if (point.lengthSq() > 1e-10) amount = shift
      }
      pull.moved = Math.max(pull.moved, Math.hypot(dx, dy), Math.abs(amount) * 0.15)
      extension.goal = clamp(pull.goal + amount, 0, 1)
    },
    release() {
      if (pull && pull.moved < 0.012) extension.goal = pull.goal > 0.5 ? 0 : 1
      pressed = pull = null
    },
  }
}

// 舊版的起步速度、加速度和兩次碰撞。反向時先煞住，避免帶著原速度穿過另一端。
export function createHinge() {
  let k = 0, v = 0, bounces = 0, goal = 0, still = false
  return {
    get openness() { return k },
    get opening() { return !!goal },
    pose(value) {
      k = clamp(value, 0, 1)
      goal = Number(k >= 0.5)
      still = k !== goal
      v = bounces = 0
    },
    setOpen(yes) {
      const next = Number(!!yes)
      if (!still && next === goal) return false
      still = false
      goal = next
      bounces = 0
      v += yes ? 2.2 : -2.2
      return true
    },
    update(dt, charm) {
      if (still || (k === goal && !v)) return
      const steps = Math.ceil(dt * 240), dir = goal ? 1 : -1
      for (let i = 0; i < steps; i++) {
        v += dir * (bounces ? 30 : 26) * dt / steps
        k += v * dt / steps
        if ((k - goal) * dir >= 0 && v * dir > 0) {
          k = goal
          v *= -0.34
          if (++bounces > 2 || Math.abs(v) < 0.35) { v = 0; break }
          charm?.kick((bounces === 1 ? 0.012 : 0.005) * dir)
        } else if (k < 0 || k > 1) {
          k = clamp(k, 0, 1)
          v *= -0.34
        }
      }
    },
  }
}

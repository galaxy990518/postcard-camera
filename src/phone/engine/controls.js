import * as THREE from 'three'
import { createKeyLight } from './key-light.js'

const { clamp } = THREE.MathUtils
const PRESS_TIME = 0.03

// 同一個十字盤只記一份原點。按鍵、側鍵和天線的軸都是零件自身座標。
export function createControls(model, extension, id) {
  const switches = new Map(), tiltAngle = id === 'b' ? 0.057 : 0.09
  const { keys, antenna, button } = model
  for (const { object } of [...Object.values(keys), button]) {
    if (!switches.has(object)) switches.set(object, {
      position: object.position.clone(), rotation: object.quaternion.clone(), age: 0, released: 0,
    })
  }
  let pressed = null, pull = null
  const origin = antenna.object.position.clone(), axis = new THREE.Vector3(), point = new THREE.Vector3()
  const plane = new THREE.Plane()
  const tint = new THREE.Color({ a: '#009cff', b: '#ff9619', c: '#ff329d' }[id])
  const sources = new Map(), dispose = createKeyLight(switches, tint, sources)

  function push(name) {
    const key = name === 'button' ? button : keys[name]
    if (!key?.object) return false
    pressed = switches.get(key.object)
    pressed.key = key
    pressed.age = pressed.released = 0
    pressed.pulse.value = 1
    return true
  }

  function update(dt) {
    const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps
    for (const [object, s] of switches) {
      if (!s.key) continue
      // 30 ms 壓到底。即使掉幀或在兩幀之間點放，也畫得到最低點。
      s.age = s.age < PRESS_TIME ? Math.min(PRESS_TIME, s.age + dt) : s.age + dt
      if (s !== pressed) s.released = Math.min(s.released + dt, Math.max(0, s.age - 0.067))
      s.pulse.value = 1 - THREE.MathUtils.smoothstep(s.age, 0.018, 0.17)
      object.position.copy(s.position)
      object.quaternion.copy(s.rotation)
      if (s.released >= 0.18) { s.key = null; continue }
      const k = s.released > 0
        ? Math.exp(-26 * s.released) * Math.cos(34 * s.released)
        : 1 - 0.82 * (1 - Math.min(1, s.age / PRESS_TIME)) ** 2
      if (s.key === button) object.translateOnAxis(button.axis, k * button.travel)
      else object.translateZ(-k * s.key.travel * (s.key.tilt || s.key === keys.ok ? 1 : 1.18))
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
    push, update, dispose, tint, sources,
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
  let k = 0, v = 0, bounces = 0, goal = 0, still = false, held = false
  return {
    get openness() { return k },
    get opening() { return !!goal },
    grab() {
      held = true
      v = bounces = 0
    },
    move(value) {
      if (held && Number.isFinite(value)) k = clamp(value, 0, 1)
    },
    release(speed = 0) {
      if (!held) return
      held = false
      const rate = Number.isFinite(speed) ? clamp(speed, -5, 5) : 0
      // 估計放手後 130 ms 的位置，輕拖看位置、快撥看方向。
      const open = k + rate * 0.13 >= 0.5
      goal = Number(open)
      still = false
      const dir = open ? 1 : -1
      v = dir * Math.max(2.2, dir * rate)
      return open
    },
    pose(value) {
      held = false
      k = clamp(value, 0, 1)
      goal = Number(k >= 0.5)
      still = k !== goal
      v = bounces = 0
    },
    setOpen(yes) {
      const next = Number(!!yes)
      if (!held && !still && next === goal) return false
      held = false
      still = false
      goal = next
      bounces = 0
      v += yes ? 2.2 : -2.2
      return true
    },
    update(dt, charm) {
      if (held || still || (k === goal && !v)) return
      const steps = Math.ceil(dt * 240), dir = goal ? 1 : -1
      let snappedOpen = false
      for (let i = 0; i < steps; i++) {
        v += dir * (bounces ? 30 : 26) * dt / steps
        k += v * dt / steps
        if ((k - goal) * dir >= 0 && v * dir > 0) {
          if (goal && !bounces) snappedOpen = true
          k = goal
          v *= -0.34
          if (++bounces > 2 || Math.abs(v) < 0.35) { v = 0; break }
          charm?.kick((bounces === 1 ? 0.012 : 0.005) * dir)
        } else if (k < 0 || k > 1) {
          k = clamp(k, 0, 1)
          v *= -0.34
        }
      }
      return snappedOpen
    },
  }
}

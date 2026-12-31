import * as THREE from 'three'
import { createSparkMesh, STAR, HEART, NOTE, BUBBLE, GLOW, RING, TRAIL } from './spark-mesh.js'

const { clamp, smoothstep, randFloat } = THREE.MathUtils
const V = THREE.Vector3, TAU = Math.PI * 2, LIMIT = 40
const types = new Map([['star', STAR], ['heart', HEART], ['note', NOTE], ['bubble', BUBBLE], ['firework', TRAIL]])
// 燈的位置在天線桿、上蓋各自的局部座標。乙的外燈透過果凍殼，丙內面亮在蝴蝶標記上。
const accents = {
  a: { colors: [0x008aff, 0x21edff, 0x7147ff], tip: [0.87, 2.51, -0.01], outer: [-0.24, 0.94, 0.43], main: [-0.38, -0.91, -0.14] },
  b: { colors: [0xff7912, 0x00e0bd, 0xffce32], tip: [0, 0.74, 0.13], outer: [0.7, 0.62, 0.35], main: [0.56, -1, -0.07] },
  c: { colors: [0xff1485, 0x9933ff, 0x29ecfc], tip: [0, 0.83, 0.11], outer: [0.6, -0.02, 0.45], main: [0, 0.97, -0.09] },
}
const strength = value => Number.isFinite(value) ? clamp(value, 0, 2) : 1
const pivotOf = ({ lid, group }) => lid.parent === group ? lid : lid.parent

export function createEffects(group, renderer) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  // 每顆最多一條尾跡，另保留開蓋光圈與兩盞燈的位置。換機和切畫質都沿用同一池。
  const mesh = createSparkMesh(LIMIT * 2 + 3)
  const ready = renderer?.compileAsync?.(mesh, new THREE.PerspectiveCamera())
  // 首幀用零個實例建好頂點緩衝與綁定，不下繪製指令，不改共用 renderer 的狀態。
  let warming = !!renderer
  mesh.onAfterRender = () => {
    warming = false
    if (!mesh.count) mesh.visible = false
  }
  group.add(mesh)
  const { kind, paint } = mesh.geometry.attributes
  const at = new V(), scale = new V(), origin = new V(), normal = new V(), rotation = new THREE.Euler()
  const q = new THREE.Quaternion(), matrix = new THREE.Matrix4(), inverse = new THREE.Matrix4()
  const particles = Array.from({ length: LIMIT }, () => ({ start: new V(), velocity: new V(), life: 0 }))
  let cursor = 0, count = 0, flash = 1, shaking = 1, force = 0
  let ringing = false, cycle = 0, volume = 0

  function draw(type, color, opacity, point, w, h = w) {
    const i = mesh.count++
    mesh.setMatrixAt(i, matrix.compose(point, q.setFromEuler(rotation), scale.set(w, h, w)))
    paint.setXYZW(i, (color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, opacity)
    kind.setX(i, type)
  }

  // 取螢幕表面或鉸鏈的座標，脫離正在抖動的機身後，粒子繼續沿原軌跡飛行。
  function relative(node) {
    node.updateWorldMatrix(true, false)
    inverse.copy(group.matrixWorld).invert()
    return matrix.multiplyMatrices(inverse, node.matrixWorld)
  }

  function emit(unit, open, type, power, hinge = false) {
    const { id, model } = unit
    const fire = type === TRAIL, bubble = type === BUBBLE
    const n = hinge ? 6 : Math.ceil((fire ? 15 : 9) * power)
    const colors = unit.finish.colors.length ? unit.finish.colors : accents[id].colors
    if (hinge) {
      origin.setFromMatrixPosition(relative(pivotOf(model)))
      origin.z += 0.16
      normal.set(0, 0, 1)
    } else {
      const screen = model.screens[open ? 'main' : 'outer'].mesh
      const m = relative(screen)
      screen.geometry.boundingBox.getCenter(origin).applyMatrix4(m)
      // 甲的內螢幕在幾何上翻面，乙丙則由父節點翻面。
      normal.set(0, 0, Math.sign(screen.geometry.attributes.normal.getZ(0)) || 1).transformDirection(m)
      origin.addScaledVector(normal, 0.09)
    }
    const phase = Math.random() * TAU
    for (let i = 0; i < n; i++) {
      const p = particles[cursor]
      cursor = (cursor + 1) % LIMIT
      if (!p.life) count++
      const side = i % 2 ? -1 : 1, angle = phase + TAU * i / n
      const speed = randFloat(0.84, 1.15) * Math.sqrt(power)
      p.type = type
      p.color = colors[i % colors.length]
      p.age = 0
      p.life = hinge ? 0.38 : fire ? 0.72 : bubble ? 1.25 : randFloat(0.82, 1.09)
      p.size = (hinge ? 0.07 : fire ? 0.062 : bubble ? 0.132 : 0.112) * randFloat(0.74, 1.24)
      p.spin = side * randFloat(1.6, 4.2)
      p.flip = !hinge && !fire && i % 3 === 2
      p.angle = fire ? angle : randFloat(-0.6, 0.6)
      p.start.copy(origin)
      p.start.x += side * (hinge ? 0.44 : fire ? 0 : randFloat(0.02, 0.18))
      const vx = fire ? Math.cos(angle) * 3.4 : side * (1.15 + (i % 5) * 0.43)
      const vy = fire ? 0.9 + Math.sin(angle) * 3.4 : hinge ? randFloat(0.8, 2.3) : 3.6 + 1.5 * Math.sin(angle)
      p.velocity.set(vx, vy, 0).multiplyScalar(speed).addScaledVector(normal, randFloat(0.72, 2.25))
      if (bubble) p.velocity.multiplyScalar(0.57)
      p.gravity = bubble ? 3.5 : fire ? 4.5 : 10
      p.arc = !fire && !hinge && i % 3 === 1 ? side * (open ? 0.97 : 1.24) : 0
    }
  }

  function fly(dt) {
    for (const p of particles) {
      if (!p.life) continue
      p.age += dt
      const t = p.age, u = t / p.life
      if (u >= 1) { p.life = 0; count--; continue }
      const fade = 1 - smoothstep(u, 0.64, 1)
      const radius = p.size * (0.32 + 0.68 * smoothstep(t, 0, 0.09)) * Math.sqrt(fade)
      at.copy(p.start).addScaledVector(p.velocity, t)
      at.y -= p.gravity * t * t / 2
      // 部分飾品沿半橢圓繞過側緣，落在機身背後。前後遮擋交給深度測試。
      if (p.arc) {
        at.x = p.start.x + p.arc * Math.sin(Math.PI * u)
        at.z = p.start.z + 0.36 * Math.sin(TAU * u) - 1.06 * smoothstep(u, 0.28, 0.79)
      }
      if (p.type === BUBBLE) at.x += 0.09 * Math.sin(7 * t + p.spin)
      if (p.type === TRAIL) {
        rotation.set(0, 0, p.angle)
        const length = 0.24 * Math.sin(Math.PI * u)
        at.x -= length * Math.cos(p.angle)
        at.y -= length * Math.sin(p.angle)
        draw(TRAIL, p.color, fade, at, length, 0.026)
        at.x += length * Math.cos(p.angle)
        at.y += length * Math.sin(p.angle)
      }
      const turn = p.spin * t
      rotation.set(0.33 * Math.sin(turn), p.flip ? turn * 1.8 : 0.57 * Math.sin(turn), p.angle + 0.58 * turn)
      draw(p.type === TRAIL ? STAR : p.type, p.color, fade, at, radius)
    }
  }

  function reset() {
    for (const p of particles) p.life = 0
    count = mesh.count = volume = 0
    mesh.visible = false
    shaking = flash = 1
  }

  function update(dt, unit, openness, snap) {
    const { motion, model, id, charm } = unit
    motion.position.set(0, 0, 0)
    motion.rotation.set(0, 0, 0)
    if (reduced?.matches) {
      if (mesh.visible || count || volume || shaking < 1) reset()
      return
    }
    const open = openness >= 0.5, theme = accents[id]
    const light = unit.finish.colors[0] ?? theme.colors[0]
    mesh.count = 0
    if (ringing || volume) {
      const prev = cycle
      cycle = (cycle + dt) % 1
      volume = clamp(volume + dt * (ringing ? 18 : -7), 0, 1)
      const beat = Math.max(0, Math.sin(cycle * TAU)) * volume
      const buzz = Math.sin(cycle * TAU * 8) * beat
      motion.position.set(buzz * 0.036, 0.09 * beat, 0)
      motion.rotation.z = buzz * 0.04
      if (ringing && prev < 0.12 && cycle >= 0.12) charm.kick(0.016)
    }
    if (shaking < 1) {
      shaking = Math.min(1, shaking + dt / 0.78)
      const swing = Math.sin(TAU * 3.5 * shaking) * (1 - shaking) ** 2 * force
      motion.position.x += 0.21 * swing
      motion.rotation.z -= 0.27 * swing
      motion.rotation.y += 0.19 * swing
    }
    if (snap) { flash = 0; emit(unit, open, STAR, 1, true) }
    if (count) fly(dt)
    rotation.set(0, 0, 0)
    if (flash < 1) {
      flash = Math.min(1, flash + dt / 0.27)
      at.setFromMatrixPosition(relative(pivotOf(model)))
      at.z += 0.18
      draw(RING, light, 1 - flash, at, 0.49 + flash * 0.77, 0.09 + flash * 0.22)
    }
    if (volume) {
      const pulse = Math.sin(cycle * TAU)
      if (pulse > 0) {
        at.fromArray(theme.tip)
        if (id === 'c' && open) at.x += 0.075 // 短天線的光暈從上蓋側邊露出
        at.applyMatrix4(relative(model.antenna.object))
        draw(GLOW, light, pulse * volume, at, 0.34)
      } else {
        at.fromArray(open ? theme.main : theme.outer).applyMatrix4(relative(model.lid))
        draw(GLOW, light, -pulse * volume, at, 0.29)
      }
    }
    mesh.visible = warming || mesh.count > 0
    if (mesh.count) mesh.instanceMatrix.needsUpdate = paint.needsUpdate = kind.needsUpdate = true
  }

  return {
    ready, update, reset,
    burst(unit, k, name, power) {
      const type = types.get(name)
      if (unit && !reduced?.matches && type !== undefined && strength(power)) emit(unit, k >= 0.5, type, strength(power))
    },
    ring(yes) {
      if (yes && !ringing) cycle = 0
      ringing = !!yes
    },
    shake(unit, k, power) {
      if (!unit || reduced?.matches || !strength(power)) return
      force = Math.min(1.15, strength(power))
      shaking = 0
      unit.charm.kick(0.044 * force)
      emit(unit, k >= 0.5, STAR, 0.55 * strength(power))
    },
    dispose() {
      mesh.removeFromParent()
      mesh.dispose()
      mesh.geometry.dispose()
      mesh.material.dispose()
    },
  }
}

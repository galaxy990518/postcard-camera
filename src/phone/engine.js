import * as THREE from 'three'
import { createCharm } from './engine/charm.js'
import { createWarmup, idle } from './engine/warmup.js'
import { createControls, createHinge } from './engine/controls.js'
import { createTargets } from './engine/targets.js'
import { createEffects } from './engine/effects.js'
import { createLook, dress } from './engine/look.js'
import { palettes } from './engine/palettes.js'

const MODELS = ['a', 'b', 'c'], LEVELS = ['high', 'mid', 'low']
const EXIT = 0.21, ENTER = 0.32

// 三個根節點一直保留。group 掛在旋轉架，lights、backdrop 直接掛在場景。
// createPhone 同步回傳，第一次繪製前 await phone.ready。之後 await setModel(id)
// 會等到新機準備好，轉場由 update(dt) 推進。畫布貼圖由引擎管理，外來 Texture 由呼叫方管理。
export function createPhone({ renderer, model = 'c', quality = 'high', box = false, toneFor, active = () => true, calm = () => true, preload = true }) {
  const group = new THREE.Group(), lights = new THREE.Group(), backdrop = new THREE.Group()
  const hinge = createHinge(), cache = new Map()
  const effects = createEffects(group, renderer)
  const look = createLook()
  let charmSpec = null, charmVersion = 0
  const warmup = renderer?.compileAsync && !box ? createWarmup(renderer, toneFor, () => previous ?? current) : null
  let epoch = 0, preloaded = false
  const textures = { main: null, outer: null }
  let current, previous, elapsed = Infinity, time = 0, disposed = false
  let wanted, ready, generation = 0, enterSide = 1, exitStart
  if (!LEVELS.includes(quality)) quality = 'high'

  function paint(slot, texture, unit) {
    const { material } = unit.model.screens[slot]
    if (!!material.map !== !!texture) material.needsUpdate = true
    material.map = texture
    material.color?.set(texture ? '#ffffff' : '#152538')
  }

  function setTexture(slot, value) {
    if (disposed) return
    const old = textures[slot]
    // setSkin 會改同一張 canvas 的尺寸，WebGL 已配置的貼圖需重建。
    if (old && old.source === value && (!old.owned || old.w === value.width && old.h === value.height)) {
      if (old.owned) old.texture.needsUpdate = true
      return
    }
    const owned = !!value && !value.isTexture
    const texture = owned ? Object.assign(new THREE.CanvasTexture(value), {
      colorSpace: THREE.SRGBColorSpace, magFilter: THREE.NearestFilter, anisotropy: 8,
    }) : value ?? null
    textures[slot] = { source: value, texture, owned, w: value?.width, h: value?.height }
    for (const unit of cache.values()) paint(slot, texture, unit)
    if (old?.owned) old.texture.dispose()
  }

  function detach(unit) {
    unit.root.removeFromParent()
    unit.model.lights.removeFromParent()
    unit.model.backdrop.removeFromParent()
    unit.controls.release()
    unit.charm.release()
  }

  function clearModels() {
    api.onModel?.(null)
    epoch++
    for (const unit of cache.values()) {
      detach(unit)
      unit.finish.dispose()
      unit.controls.dispose()
      unit.charm.dispose()
      const { model, maps } = unit
      for (const slot in maps) model.screens[slot].material.map = maps[slot]
      model.dispose()
    }
    cache.clear()
    previous = current = lastUnit = lastHit = null
    elapsed = Infinity
    preloaded = false
  }

  function show(unit) {
    effects.reset()
    unit.finish.nav(look.value.nav)
    unit.finish.update()
    if (unit.charmVersion !== charmVersion) {
      unit.charm.setDesign(charmSpec)
      unit.charmVersion = charmVersion
    }
    group.add(unit.root)
    lights.add(unit.model.lights)
    backdrop.add(unit.model.backdrop)
    api.onModel?.(unit.model, unit.id)
  }

  function build(id, createModel, extension = { value: 0, goal: 0, speed: 0 }) {
    const model = createModel({ renderer, quality, id, materialOwner: look })
    const root = new THREE.Group(), motion = new THREE.Group()
    root.add(motion)
    motion.add(model.group)
    const controls = createControls(model, extension, id)
    const finish = dress(model, controls, look, id)
    const targets = createTargets(model)
    const charm = createCharm(model, id, quality)
    const maps = { main: model.screens.main.material.map, outer: model.screens.outer.material.map }
    const unit = { id, model, root, motion, createModel, controls, targets, charm, maps, extension, finish, charmVersion: 0 }
    cache.set(id, unit)
    for (const slot in textures) if (textures[slot]) paint(slot, textures[slot].texture, unit)
    model.pose(hinge.openness)
    charm.update(0, true)
    return unit
  }

  // 閒置載入和手動換機共用同一份模型和編譯工作。切畫質後過期的工作不再碰場景。
  async function quiet(id, version) {
    await idle()
    while (version === epoch && (!active() || wanted !== id && (elapsed !== Infinity || !calm()))) { // 手機那一面沒開著時先不預載
      await new Promise(resolve => setTimeout(resolve, 80))
    }
  }

  async function load(id, version) {
    let unit = cache.get(id)
    if (!unit) {
      const module = box ? await import('./engine/box.js') : await import(`./models/${id}.js`)
      if (version !== epoch) return
      unit = cache.get(id)
      if (!unit) {
        unit = build(id, module.createModel)
        if (warmup && current) unit.preparing = warmup.prepare(unit, () => epoch === version, () => quiet(id, version))
      }
    }
    await effects.ready
    await unit.preparing
    if (version === epoch) return unit
  }

  function first(unit) {
    current = unit
    show(unit)
    api.update(0, time)
    if (!warmup) return
    const version = epoch
    warmup.afterDisplay(unit.model.screens.outer.mesh, async () => {
      if (quality === 'low' || !preload) return
      for (const id of MODELS) {
        if (version !== epoch) return
        if (id === unit.id) continue
        await quiet(id, version)
        if (version !== epoch) return
        try { await load(id, version) }
        catch (error) { console.warn('手機預載失敗', id, error); return }
      }
      if (version === epoch) preloaded = true
    })
  }

  function setModel(id) {
    if (disposed || !MODELS.includes(id)) return Promise.resolve(false)
    if (wanted === id) return ready
    wanted = id
    const request = ++generation
    ready = load(id, epoch).then(unit => {
      if (!unit || generation !== request) return false
      if (!current) first(unit)
      else if (unit !== current) {
        // 退場途中連點，只替換等待入場的機型。選回原機時平順地轉回來。
        if (!previous) {
          previous = current
          exitStart = { scale: previous.root.scale.x, x: previous.root.position.x, angle: previous.root.rotation.y }
          enterSide = 1
          elapsed = 0
        }
        current = unit
        if (current === previous) {
          previous = null
          enterSide = -1
          elapsed = EXIT + ENTER * (1 - elapsed / EXIT)
        }
        api.update(0, time)
      }
      return true
    }).catch(error => {
      if (request !== generation || disposed) return false
      wanted = null
      throw error
    })
    return ready
  }

  function transition(dt) {
    elapsed += dt
    if (previous) {
      if (elapsed < EXIT) {
        const k = THREE.MathUtils.smoothstep(elapsed, 0, EXIT)
        previous.root.scale.setScalar(THREE.MathUtils.lerp(exitStart.scale, 0.02, k))
        previous.root.rotation.y = THREE.MathUtils.lerp(exitStart.angle, 2.3, k)
        previous.root.position.x = THREE.MathUtils.lerp(exitStart.x, -0.75, k)
        return
      }
      detach(previous)
      previous = null
      show(current)
    }
    const k = 1 - THREE.MathUtils.smoothstep(elapsed, EXIT, EXIT + ENTER)
    current.root.scale.setScalar(1 - 0.98 * k)
    current.root.rotation.y = -2.3 * k * enterSide
    current.root.position.x = 0.75 * k * enterSide
    if (!k) elapsed = Infinity
  }

  // 同一幀的 partAt → press 共用命中結果，鍵縫才要再算一次距離。
  const lastRay = new THREE.Ray()
  let lastUnit, lastHit
  function direct(ray) {
    if (lastUnit === current && lastRay.equals(ray)) return lastHit
    group.updateWorldMatrix(true, true)
    lastRay.copy(ray)
    lastUnit = current
    const hit = current.targets.pick(ray), charm = current.charm.hit(ray)
    lastHit = charm && (!hit || charm.distance < hit.distance)
      ? { name: 'charm', index: charm.index } : hit
    return lastHit
  }

  function pick(ray, reach = 0) {
    if (!current || previous || !ray) return null
    const hit = direct(ray)
    if (hit?.name === 'screen') return hinge.openness < 0.5 ? { name: 'lid' } : null
    if (hit && hit.name !== 'base') return hit
    if (reach > 0 && hinge.openness >= 0.75) {
      const name = current.targets.nearestKey(ray, reach)
      if (name) return { name }
    }
    return null
  }

  function notifyOpen(open) {
    current?.charm.kick(open ? 0.025 : -0.019)
    api.onOpen?.(open)
  }

  const api = {
    group, lights, backdrop, onKey: null, onOpen: null, onModel: null, // onModel(model, id)：換上哪一支；null 是舊的要丟掉
    get model() { return current?.model }, setModel,
    get ready() { return ready },
    get modelId() { return current?.id ?? wanted },
    get visibleId() { return previous?.id ?? api.modelId },
    get cachedModels() { return [...cache.keys()] },
    get preloaded() { return preloaded },
    get switching() { return elapsed !== Infinity || !!wanted && wanted !== current?.id },
    get quality() { return quality },
    get antennaExtension() { return THREE.MathUtils.clamp(current?.extension.value ?? 0, 0, 1) },
    get openness() { return hinge.openness },
    get opening() { return hinge.opening },
    get look() { return look.value },
    get palettes() { return palettes[api.modelId] },
    setLook(patch) {
      if (disposed) return
      const nav = look.set(patch)
      current?.finish.nav(nav)
    },
    setCharm(spec) {
      if (disposed) return
      charmSpec = spec
      charmVersion++
      if (current) {
        current.charm.setDesign(spec)
        current.charmVersion = charmVersion
      }
    },
    burst(kind, { power = 1 } = {}) { effects.burst(current, hinge.openness, kind, power) },
    ring(yes) { effects.ring(yes) },
    shake(power = 1) { effects.shake(current, hinge.openness, power) },
    setOpenness(k) { hinge.pose(k) }, // 定格測試用
    setOpen(yes) {
      if (disposed || !hinge.setOpen(yes)) return
      notifyOpen(!!yes)
    },
    fold: {
      grab: hinge.grab,
      move: hinge.move,
      // speed 是每秒走過幾次完整行程，往打開的方向為正。
      release(speed) {
        const open = hinge.release(speed)
        if (open !== undefined) notifyOpen(open)
      },
    },
    screenAt(ray) {
      return current && !previous && ray ? current.targets.screenAt(ray, hinge.openness) : null
    },
    press(ray, { reach = 0 } = {}) {
      if (!current) return false
      // 實體鍵盤也走同一套按壓動畫和 onKey。
      const hit = typeof ray === 'string' ? { name: 'key:' + ray } : pick(ray, reach)
      if (!hit) return false
      const { name } = hit
      if (name === 'charm') current.charm.grab(hit.index, ray)
      else if (name === 'antenna') current.controls.grab(ray, hit.point)
      else if (name === 'button' || name === 'lid') {
        if (name === 'button') current.controls.push('button')
        api.setOpen(!hinge.opening)
      } else if (name.startsWith('key:') && current.model.keys[name.slice(4)] && current.controls.push(name.slice(4))) api.onKey?.(name.slice(4))
      else return false
      return true
    },
    drag(ray, dx = 0, dy = 0) {
      if (ray) current?.charm.pull(ray)
      current?.controls.drag(ray, dx, dy)
    },
    release() { api.fold.release(0); current?.controls.release(); current?.charm.release() },
    hover(ray) { return !!pick(ray) },
    partAt(ray) { return pick(ray)?.name },
    setScreen(value) { setTexture('main', value) },
    setOuterScreen(value) { setTexture('outer', value) },
    setQuality(next) {
      if (disposed || !LEVELS.includes(next) || next === quality) return
      quality = next
      const old = current
      clearModels()
      if (old) first(build(old.id, old.createModel, old.extension))
      if (wanted && wanted !== current?.id) {
        const id = wanted
        wanted = null
        setModel(id)
      }
    },
    update(dt, now = time + dt) {
      if (disposed) return
      lastUnit = null
      time = now
      if (elapsed !== Infinity) transition(dt)
      const snappedOpen = hinge.update(Math.min(dt, 1), current?.charm)
      if (!current) return
      look.update(dt)
      current.finish.update()
      current.model.pose(hinge.openness)
      current.controls.update(Math.min(dt, 0.1))
      current.model.update?.(dt, time)
      effects.update(dt, current, hinge.openness, snappedOpen)
      current.charm.update(dt, elapsed !== Infinity)
    },
    dispose() {
      if (disposed) return
      disposed = true
      charmSpec = null
      clearModels()
      effects.dispose()
      warmup?.dispose()
      for (const slot in textures) {
        if (textures[slot]?.owned) textures[slot].texture.dispose()
        textures[slot] = null
      }
      for (const node of [group, lights, backdrop]) node.removeFromParent()
    },
  }
  setModel(MODELS.includes(model) ? model : 'c')
  return api
}

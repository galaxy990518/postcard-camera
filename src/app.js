// 組裝，由「總管」分頁維護。網址參數：?theme=orchard&view=hero&t=1.5&only=camera
import * as THREE from 'three'
import { createCamera } from './camera/index.js'
import { createPlants } from './plants/index.js'
import { createWorld } from './world/index.js'
import { createFlow } from './flow.js'
import { createDolly, createHint, createGovernor, createSwitch } from './stage.js'
import { THEMES, DEFAULT_THEME } from './themes.js'

const VIEWS = { hero: [0.27, -0.42, -0.12], front: [0, 0, 0], left: [0, Math.PI / 2, 0], right: [0, -Math.PI / 2, 0], back: [0, Math.PI, 0], top: [Math.PI / 2, 0, 0] }

export function start(opts = {}) {
  const q = new URLSearchParams(location.search)
  const only = q.get('only') ?? opts.only
  const view = q.get('view') ?? 'hero'
  const frozen = q.has('t') ? Number(q.get('t')) : null
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.debug.checkShaderErrors = import.meta.env.DEV // 正式版不逐一檢查，顯示卡才能同時編譯
  const marks = [['建立開始', performance.now()]], mark = (n) => marks.push([n, performance.now()]); window.__marks = marks
  document.querySelector('#app').append(renderer.domElement)
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(28, 1, 0.1, 200)

  const world = createWorld({ renderer, scene, camera: eye, onTheme: setTheme, onMake: () => flow.pick() })
  const rig = new THREE.Group(); scene.add(rig)
  const cam = createCamera({ renderer }); if (only !== 'plants' && only !== 'world') rig.add(cam.group)
  const plants = createPlants({ renderer }); if (only !== 'camera' && only !== 'world') { plants.group.position.copy(cam.anchors.lens.position); rig.add(plants.group) }
  const base = VIEWS[view] ?? VIEWS.hero
  rig.rotation.set(...base)

  let governor = null, stage = 'camera', phone = null, switching = false, decorating = false, level = 'high'
  let themeId = q.get('theme') ?? DEFAULT_THEME
  const flow = createFlow({ scene, eye, cam, plants, world, theme: () => themeId, onDrop: (f) => { if (stage !== 'phone' && !switching) return false; phone?.setPhoto(f); return true } })
  function setTheme(id) { if (!THEMES[id]) return; themeId = id; governor?.rest(2); document.documentElement.dataset.theme = id; cam.setTheme(id); plants.setTheme(id); world.setTheme(id); flow.setTheme(id) }
  setTheme(themeId)
  if (q.has('icon')) scene.traverse((o) => { if (o.name === 'HELLO') o.material.visible = false }) // 給 scripts/share.mjs 拍圖示用

  const ndc = new THREE.Vector2(9, 9), ray = new THREE.Raycaster()
  // 指標：先問花，再問相機零件，都沒碰到才是轉相機
  const orbit = { yaw: 0, pitch: 0, vy: 0, vp: 0, idle: 0 }
  let held = null, px = 0, py = 0
  const castTo = (x, y) => { ndc.set(x, y); ray.setFromCamera(ndc, eye); return ray.ray }
  const away = () => { ndc.set(9, 9); renderer.domElement.style.cursor = '' }
  function down(x, y) {
    if (stage === 'phone') return phone.down(x, y)
    const r = castTo(x, y); px = x; py = y
    orbit.vy = orbit.vp = 0
    if (flow.mode !== 'home') { held = flow.mode === 'frame' && cam.press?.(r) ? 'part' : null; return held } // 拍照流程中不轉相機
    if (plants.tap?.(r)) { held = 'orbit'; return 'flower' } // 花在最前面，先問花；按著花拖曳一樣可以轉相機
    held = cam.press?.(r) ? 'part' : 'orbit'
    return held
  }
  function move(x, y) {
    if (stage === 'phone') return phone.move(x, y)
    if (dolly.pinching()) { px = x; py = y; if (held === 'orbit') orbit.vy = orbit.vp = 0; return }
    const r = castTo(x, y), dx = x - px, dy = y - py; px = x; py = y
    if (held === 'part') cam.drag?.(r, dx, dy)
    else if (held === 'orbit') {
      orbit.vy = dx * 2.6 * Math.max(1, eye.aspect * 0.7); orbit.vp = -dy * 1.4
      orbit.yaw += orbit.vy; orbit.pitch += orbit.vp
    }
  }
  function up(ok = true) { if (stage === 'phone') return phone.up(ok); if (held === 'part') cam.release?.(); held = null }
  const at = (f) => (e) => f((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  const el = renderer.domElement
  // 手指按久一點不要跳出「複製」選單；寫字的欄位和相簿照片照舊
  if (matchMedia('(pointer: coarse)').matches) document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input[type=text],textarea,img')) e.preventDefault() })
  // 手機那面一次只認一根手指；相機要留給兩指推近
  let finger = null
  const other = (e) => stage === 'phone' && finger !== null && e.pointerId !== finger
  el.addEventListener('pointerdown', (e) => { if (other(e) || switching) return; finger = e.pointerId; el.setPointerCapture(e.pointerId); at(down)(e) })
  addEventListener('pointermove', (e) => {
    if (other(e)) return
    const cursor = at(move)(e); if (stage === 'phone') { el.style.cursor = cursor; return }
    el.style.cursor = held ? 'grabbing' : cam.hover?.(ray.ray) ? 'pointer' : 'grab'
  })
  addEventListener('pointerup', (e) => { if (other(e)) return; finger = null; up(); if (e.pointerType !== 'mouse') away() })
  addEventListener('pointercancel', (e) => { if (other(e)) return; finger = null; up(false); away() }); addEventListener('blur', () => { finger = null; up(false); away() })
  document.documentElement.addEventListener('pointerleave', () => { if (!held) away() })
  function resize() {
    renderer.setSize(innerWidth, innerHeight); eye.aspect = innerWidth / innerHeight
    eye.fov = eye.aspect < 1 ? 48 : 28; eye.position.z = Number(q.get('dist') ?? (eye.aspect < 1 ? 11 : 9)); eye.updateProjectionMatrix(); world.resize(innerWidth, innerHeight); phone?.resize()
  }
  addEventListener('resize', resize); resize()

  // 推近時把鏡頭移到畫面中間
  const hint = createHint(matchMedia('(pointer: coarse)').matches ? '拖曳轉動・兩指推近・鏡頭和零件都可以點' : '拖曳轉動・滾輪推近・鏡頭和零件都可以點')
  const dolly = createDolly(renderer.domElement, { active: () => stage === 'camera' && flow.mode === 'home', onUse: hint.hide })
  renderer.domElement.addEventListener('pointerdown', hint.hide)
  const focus = new THREE.Vector3(), turn = new THREE.Euler()

  function quality(id) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, { high: 2, mid: 1.4, low: 1 }[id])); resize()
    cam.setQuality?.(id); plants.setQuality?.(id); world.setQuality?.(id); phone?.setQuality(id); level = id; document.documentElement.dataset.quality = id
  }

  // 相機和手機兩面：切換時蓋一層淡色，底下換好再掀開
  // 手機那面自己看流暢度：只調解析度，不重做模型（重做一次要凍住一兩秒）
  const SHARP = matchMedia('(pointer: coarse)').matches ? { high: 1.6, mid: 1.25, low: 1 } : { high: 2, mid: 1.4, low: 1 }
  const sharpen = (id) => { renderer.setPixelRatio(Math.min(devicePixelRatio, SHARP[id])); renderer.setSize(innerWidth, innerHeight); phone.resize() }
  let phoneGovernor = null
  let look = null // 相機那面的色調和影子設定，切去手機前記下來，回來時還原
  const toggle = createSwitch((id) => showStage(id))
  async function showStage(id) {
    if (id === stage || switching || flow.mode !== 'home') return
    switching = true; if (id === 'phone') { flow.cancel(); look = { tone: renderer.toneMapping, shadow: renderer.shadowMap.enabled } }
    const back = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, { high: 2, mid: 1.4, low: 1 }[level])); resize(); if (look) { renderer.toneMapping = look.tone; renderer.shadowMap.enabled = look.shadow; renderer.shadowMap.needsUpdate = true } }
    hint.hide(); toggle.busy(true); toggle.set(id); up(false); away(); governor?.rest(4)
    try {
      await toggle.veil(true)
      if (id === 'phone' && !phone) {
        const { createPhoneStage } = await import('./phone-stage.js')
        phone = await createPhoneStage({ renderer, quality: level, photos: (n) => flow.photos(n), now: frozen === null ? undefined : new Date(2026, 11, 31, 10, 28), onBusy: (on) => { decorating = on }, onLeave: () => showStage('camera'), onFit: () => { if (phoneGovernor) { sharpen(phoneGovernor.level); phoneGovernor.rest(2) } } }); window.__phone = phone
      }
      if (id === 'phone') { phone.show(); phone.update(0); if (phoneGovernor) sharpen(phoneGovernor.level); else phoneGovernor = createGovernor(sharpen, level); await renderer.compileAsync(phone.scene, phone.eye).catch(() => {}); phone.render() } else { phone.hide(); back() }
      stage = id
    } catch (e) { console.warn('手機沒載成功', e); toggle.set(stage); if (stage === 'camera') { phone?.hide(); back() } }
    toggle.veil(false); toggle.busy(false); switching = false; governor?.rest(2); phoneGovernor?.rest(2)
  }

  let last = 0, time = 0
  const lean = { x: 0, y: 0 }, home = [0, 0, 0, 0, 0, 0, 1]
  function step(dt) {
    time += dt; toggle.away(flow.mode !== 'home' || decorating)
    if (stage === 'phone') return phone.update(dt)
    if (view === 'hero') {
      if (held !== 'orbit') { // 放手後有慣性，停一下再慢慢轉回正面
        orbit.yaw += orbit.vy * dt * 60; orbit.pitch += orbit.vp * dt * 60
        const f = Math.exp(-dt * 3.5); orbit.vy *= f; orbit.vp *= f
        orbit.idle = held ? 0 : orbit.idle + dt
        if (orbit.idle > (Math.cos(orbit.yaw) < 0 ? 8 : 2.5)) { // 在背面多等一下，才來得及玩轉輪和螢幕
          const home = Math.round(orbit.yaw / (Math.PI * 2)) * Math.PI * 2, k = Math.min(1, dt * 1.8)
          orbit.yaw += (home - orbit.yaw) * k; orbit.pitch += -orbit.pitch * k
        }
      } else orbit.idle = 0
      orbit.pitch = THREE.MathUtils.clamp(orbit.pitch, -1, 1)
      const seen = Math.abs(ndc.x) <= 1 && !held, k = Math.min(1, dt * 4)
      lean.x += ((seen ? -ndc.y * 0.12 : 0) - lean.x) * k; lean.y += ((seen ? ndc.x * 0.25 : 0) - lean.y) * k
      const tall = eye.aspect < 1
      home[0] = tall ? -0.12 : -0.2; home[1] = -0.2 + Math.sin(time * 1.1) * 0.05
      home[3] = base[0] + orbit.pitch + lean.x; home[4] = base[1] + orbit.yaw + lean.y; home[5] = base[2] * Math.cos(orbit.yaw); home[6] = tall ? 0.8 : 0.94
      if (flow.mode !== 'home') hint.hide() // 不要蓋到取景和明信片的按鈕
      const near = dolly.update(dt)
      if (near > 0.001) {
        const s = home[6] * (1 + near * (tall ? 0.8 : 1.15)); home[6] = s
        focus.set(0.1, -0.02, 0.6).multiplyScalar(s).applyEuler(turn.set(home[3], home[4], home[5]))
        const e = near * near * (3 - 2 * near) * 0.9; home[0] += (-focus.x - home[0]) * e; home[1] += (-focus.y - home[1]) * e
      }
      if (flow.mode !== 'home') orbit.yaw = orbit.pitch = orbit.vy = orbit.vp = 0
      flow.update(rig, home, ndc, dt, time)
    }
    rig.updateMatrixWorld(true)
    ray.setFromCamera(ndc, eye)
    plants.setPointer(ray.ray, ndc); world.setPointer(ndc)
    cam.update(dt, time); plants.group.position.copy(cam.anchors.lens.position); plants.update(dt, time); world.update(dt, time)
  }
  const draw = () => (stage === 'phone' ? phone.render() : world.render())
  if (frozen !== null) {
    // 截圖用：固定步長跑到指定秒數，每次結果一樣；window.__poke 可以模擬滑鼠
    const go = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) step(1 / 60); draw() }
    go(frozen); window.__step = go; window.__pointer = (x, y) => ndc.set(x, y); Object.assign(window, { __flow: flow, __down: down, __move: move, __up: up, __stage: showStage }); window.__ready = true
    if (q.has('quality')) quality(q.get('quality'))
  } else {
    governor = createGovernor(quality, q.get('quality') ?? 'high'); governor.rest(5)
    // 先把畫面準備好，再開場：相機轉著飛進來，花從鏡頭裡竄出來
    mark('建好'); step(1 / 60)
    cam.precompile(renderer, scene, eye).catch(() => {}).then(open)
  }
  function open() {
    mark('編譯好'); cam.warm(renderer, scene, eye); mark('暖身'); world.render(); mark('第一張')
    if (view === 'hero' && !q.has('still')) { flow.intro(); plants.grow?.() }
    document.querySelector('#load')?.classList.add('done'); setTimeout(() => { document.querySelector('#load')?.remove(); hint.show() }, 2600)
    let warmed = false
    renderer.setAnimationLoop((ms) => {
      const gap = last ? ms - last : 16; last = ms; if (flow.covered) return // 相簿蓋住整面，不用畫
      step(Math.min(0.05, gap / 1000)); draw(); if (stage !== 'phone') governor.frame(gap); else if (!phone.capturing) phoneGovernor.frame(gap); window.__ready = true
      if (!warmed && time > 3.5 && stage === 'camera' && !switching) { warmed = true; world.warm?.() }
    })
  }
  window.__info = () => ({ ...renderer.info.render, quality: document.documentElement.dataset.quality })
  window.__quality = quality; window.__tone = () => ({ now: renderer.toneMapping, camera: look?.tone }); window.__dolly = dolly
}

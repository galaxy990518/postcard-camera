// 背景分頁：光、反射環境、背景、HELLO、前景植物、介面、後製。介面約定見 docs/分工/共同約定.md
import * as THREE from 'three'
import { createLight } from './light.js'
import { createHello } from './hello.js'
import { createForeground } from './foreground.js'
import { createUI } from './ui.js'
import { createPost } from './post.js'
import { createBackdrop } from './backdrop.js'
import { job, pace } from './jobs.js'
import { compile, drained } from './util.js'
import { createOrchard } from './orchard.js'
import { createIsland } from './island.js'
import { createSunset } from './sunset.js'
import { createY2k } from './y2k.js'

const STAGES = { orchard: createOrchard, island: createIsland, sunset: createSunset, y2k: createY2k }
const SWITCH = 1.1 // 換主題的秒數

// ACES 會把鈷藍、桃紅壓灰，Neutral 會把亮的花瓣洗白。這裡三個色版各自壓高光：0.72 以下原色不動，再亮也保持濃
function vividToneMapping() {
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{[^}]*\}/,
    'vec3 CustomToneMapping( vec3 color ) { color = max(color * toneMappingExposure, 0.); vec3 hi = 1. - .28 * exp(-(color - .72) / .28); return mix(color, hi, step(.72, color)); }')
}

export function createWorld({ renderer, scene, camera, onTheme, onMake }) {
  vividToneMapping(); renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false
  scene.background = null

  const light = createLight({ renderer, scene }), hello = createHello(renderer), front = createForeground(), post = createPost(renderer), backdrop = createBackdrop(renderer, post.shared), ui = createUI(onTheme, onMake)
  front.group.userData.still = true; scene.add(hello.mesh, front.group)
  const stages = {}, ptr = new THREE.Vector2(), aim = new THREE.Vector2(), calm = matchMedia('(prefers-reduced-motion: reduce)')
  let id = null, now = 0, since = Infinity, quality = 'high', rich = false, dead = false, warming = null
  const jobs = {}, prepare = (k) => (jobs[k] ??= job(build(k)))
  function* build(k) { const s = yield* STAGES[k]({ renderer, shared: post.shared }); s.setQuality?.(quality); s.setRich?.(rich); s.resize(camera); stages[k] = s; return s }
  const stage = (k) => stages[k] ?? prepare(k).finish()

  // 不推進時間，只把東西擺到該在的位置：第一次更新前、改視窗大小後都要用
  const place = () => { if (id) { backdrop.refresh(); stage(id).update(0, now, ptr); hello.update(0, aim, now); front.update(0, now, aim) } }

  // 有些驅動程式到第一次真的畫才編譯，而且畫面、暫存圖各編一次：換主題會走的路都先畫一個小點
  function* rehearse(s) {
    const tiny = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: post.samples }), far = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
    const old = post.scene.children[0], paths = [[far, s.far, camera], ...[tiny, null].flatMap((t) => [[t, backdrop.scene, backdrop.cam], [t, s.near, camera], [t, post.scene, post.cam]])]
    for (const [target, what, cam] of paths) {
      if (!what) continue
      yield compile(renderer, what, cam, target)
      const auto = renderer.autoClear, seen = old.visible; renderer.autoClear = false; old.visible = true
      // 直接畫在畫面上的只留左下角一個點，下一張畫面馬上蓋掉
      if (target) renderer.setRenderTarget(target); else { renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true) }
      renderer.render(what, cam)
      renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.autoClear = auto; old.visible = seen; yield drained(renderer)
    }
    tiny.dispose(); far.dispose()
  }
  async function warmUp() {
    const stop = () => dead
    for (const k of Object.keys(STAGES)) for (const j of [prepare(k), light.prepare(k), front.prepare(k)]) { await pace(j, stop); if (dead) return }
    for (const k of Object.keys(STAGES)) await pace(job(function* () {
      const s = stage(k)
      for (const t of s.textures) { renderer.initTexture(t); yield drained(renderer) }
      for (const m of front.prepare(k).finish()) { renderer.initTexture(m.material.map); yield drained(renderer) }
      yield* rehearse(s)
    }()), stop)
    if (dead) return
    await pace(job(function* () {
      let ready; hello.rehearse(() => { ready = renderer.compileAsync(hello.mesh, camera, scene) }); yield ready.catch(() => {}).then(() => drained(renderer)) // 要帶著主場景的燈，不然正式畫時會再編一次
      hello.rehearse(() => { const auto = renderer.autoClear; renderer.autoClear = false; renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true); renderer.render(scene, camera); renderer.setScissorTest(false); renderer.autoClear = auto }); yield drained(renderer)
    }()), stop)
  }

  return {
    setTheme(next) {
      if (!STAGES[next] || next === id) return
      const first = id === null, soft = !first && !calm.matches
      if (soft) post.capture(() => backdrop.draw(stages[id], camera)) // 留住舊背景，讓新的從色票擴散開
      id = next; light.set(id); ui.set(id); post.setTheme(id, !soft); front.set(id, !soft); hello.set(id, !soft)
      if (soft) { since = 0; post.reveal(0, ui.origin(id)) } else { light.blend(id, 1); post.finish() }
      place()
    },
    // home、frame、print、result：收起首頁按鈕；取景和看明信片時 HELLO 退到背景
    setMode(mode) { ui.setMode(mode); hello.fade(mode === 'frame' || mode === 'result' ? 0.14 : 1) },
    // 商品照：y2k 的背景稍微失焦、泡泡換成有反射和虹彩的。預設關，手機頁才開
    setProduct(on) { rich = on; hello.soften(on); for (const k in stages) stages[k].setRich?.(on); backdrop.refresh() },
    setPointer(ndc) { if (Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1) aim.copy(ndc) },
    resize(w, h) { hello.resize(camera); front.resize(camera); post.resize(w, h); for (const k in stages) stages[k].resize(camera); place() },
    // high 全開；mid 關顆粒、背景和陰影貼圖小一號；low 再小，海面碎光少一層
    setQuality(q) { quality = q; light.setQuality(q); post.setQuality(q); backdrop.setQuality(q); for (const k in stages) stages[k].setQuality?.(q) },
    // 趁空檔把另外兩套先準備好，第一次切換才不會頓。回傳的 Promise 只給測試用
    warm() { return (warming ??= warmUp().catch((e) => console.warn('背景預先準備沒做完，切換時會再做', e))) },
    update(dt, time) {
      now = time; ptr.lerp(aim, Math.min(1, dt * 3.5))
      if (since < SWITCH) {
        since += dt; light.blend(id, Math.min(1, dt * 6))
        if (since >= SWITCH) { light.blend(id, 1); post.finish() } else post.reveal(since / SWITCH)
      }
      stage(id).update(dt, time, ptr); hello.update(dt, aim, time); front.update(dt, time, aim); post.update(dt, time); backdrop.tick(dt); light.shadow(dt)
    },
    render() {
      renderer.info.reset(); renderer.autoClear = false
      renderer.clear(); backdrop.draw(stages[id], camera); post.render()
      renderer.clearDepth(); renderer.render(scene, camera)
      renderer.autoClear = true
    },
    dispose() {
      dead = true; backdrop.dispose(); renderer.shadowMap.autoUpdate = true
      for (const k in stages) stages[k].dispose()
      scene.remove(hello.mesh, front.group); hello.dispose(); front.dispose(); light.dispose(); post.dispose(); ui.dispose()
      renderer.info.autoReset = true
    },
  }
}

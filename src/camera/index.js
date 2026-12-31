// 相機本體。介面見 docs/分工/共同約定.md、第二輪.md
import * as THREE from 'three'
import { THEMES } from '../themes.js'
import { merge, setDetail } from './geo.js'
import { createMaterials } from './materials.js'
import { createStudio, fanOn } from './studio.js'
import { standby, flare } from './textures.js'
import { buildShell, buildGrip, buildBezel, LENS, HY, FINDER, FLASH } from './body.js'
import { LENS_PARTS, buildGlass, buildIris } from './lens.js'
import { buildDetails, buildButton, buildDial, buildWheel, buildDot, buildEye, buildLid, finderGlass, flashBowl, flashCover, screenGlass, SHUTTER, DIAL, WHEEL, DOT, EYE } from './details.js'
import { buildStrap } from './strap.js'
import { createPlay } from './play.js'
import { createViewfinder } from './viewfinder.js'
import { createPrinter } from './print.js'
import { createY2k } from './y2k.js'

const CAP = { orchard: new THREE.Color(0.7, 0.64, 0.6), island: new THREE.Color(0.7, 0.66, 0.62), sunset: new THREE.Color(0.7, 0.67, 0.72), y2k: new THREE.Color(1, 1, 1) }
const CAP_EDGE = { orchard: [0.62, 0.3, 0.13], island: [0.6, 0.38, 0.24], sunset: [0.62, 0.3, 0.36], y2k: [0.5, 0.4, 0.9] } // 頂蓋側對觀眾時的加深色

export function createCamera({ renderer }) {
  // group 給外面用；inner 是真的相機，快門的後座力只動 inner，花靠 anchors.lens 跟上
  const group = new THREE.Group(), inner = new THREE.Group(); group.add(inner)
  const mats = createMaterials(), m = mats.m, studio = createStudio(renderer), idle = standby(), flareTex = flare()
  const sub = (x, y, z, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g }
  // 機身上所有固定形狀的零件。換細緻度時用同一個函式再建一份，只把幾何換過來
  function buildModel(inner) {
    const parts = []
    const mesh = (geo, mat, parent = inner, shadow = true) => { const o = new THREE.Mesh(geo, mat); o.receiveShadow = shadow; o.userData.shadow = shadow; parent.add(o); parts.push(o); return o }
    // 同一組、同材質的零件合併成一個，減少繪製次數
    const collect = (build, parent, shadow) => { const bag = {}; build((k, g) => (bag[k] ??= []).push(g)); for (const k in bag) mesh(merge(bag[k]), m[k], parent, shadow); return parent }
    const shell = buildShell()
    mesh(shell.cap, m.cap).userData.skin = 'cap'
    // Y2K 的握把位置換成透明窗，所以機身另外備一份不含握把的幾何。其他主題維持原本整塊
    const grip = buildGrip(), bezel = buildBezel(), full = merge([shell.body, grip, bezel]), body = mesh(full, m.body)
    Object.assign(body.userData, { skin: 'body', full, bare: merge([shell.body, bezel]) })
    collect(buildDetails, inner)
    const axis = sub(LENS.x, LENS.y, 0, inner), lens = {}
    for (const k in LENS_PARTS) lens[k] = collect(LENS_PARTS[k], sub(0, 0, 0, axis))
    const button = collect(buildButton, sub(SHUTTER.x, HY, SHUTTER.z, inner))
    const dial = collect(buildDial, sub(DIAL.x, HY, DIAL.z, inner))
    const wheel = collect(buildWheel, sub(WHEEL.x, WHEEL.y, -0.5, inner)), dot = collect(buildDot, sub(DOT.x, DOT.y, -0.5, inner))
    const eye = collect(buildEye, sub(EYE.x, EYE.y, EYE.z, inner), false)
    const lids = [1, -1].map((dir) => { const l = mesh(buildLid(), m.body, inner, false); l.position.set(FINDER.x, FINDER.y + dir * 0.1, 0.475); l.userData.dir = dir; l.userData.skin = 'body'; return l })
    mesh(finderGlass(), m.glass, inner, false).renderOrder = 4
    mesh(flashBowl(), m.glow, inner, false)
    mesh(flashCover(), m.prism, inner, false).renderOrder = 4
    const screenMesh = mesh(screenGlass(), m.screen, inner, false)
    return { parts, lens, button, dial, wheel, dot, eye, lids, screenMesh }
  }
  const { parts, lens, button, dial, wheel, dot, eye, lids, screenMesh } = buildModel(inner)
  const glass = buildGlass(m.glass), iris = buildIris(m.blade); lens.core.add(glass.group, iris.mesh)
  const strap = buildStrap(m); inner.add(strap.group)
  const strapMeshes = []; strap.group.traverse((o) => o.isMesh && strapMeshes.push(o))
  // 只有夠大的零件投影子：每個投影子的零件都要多畫一次，小東西的影子看不出來
  const casts = (o, min) => { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); return o.userData.shadow !== false && ![m.ink, m.mark, m.black, m.gloss].includes(o.material) && o.geometry.boundingSphere.radius > min }
  const shadows = (min) => { parts.forEach((o) => { o.castShadow = casts(o, min) }); strapMeshes.forEach((o) => { o.castShadow = casts(o, min) }) }
  shadows(0.25)

  let quality = 'high', extra = null, theme = ''
  const makeExtra = () => createY2k({ env: studio.get('y2k'), inner, strap, button, dial, wheel, dot })
  // Y2K 換一套銀漆外殼和上蓋材質，加上專屬零件；換走就收掉
  function dress(id) {
    const on = id === 'y2k'
    parts.forEach((o) => { if (o.userData.full) o.geometry = on ? o.userData.bare : o.userData.full })
    parts.forEach((o) => { if (o.userData.skin === 'body') o.material = on ? m.silverBody : m.body; else if (o.userData.skin === 'cap') o.material = on ? m.silverCap : m.cap })
    if (on && !extra) { setDetail(LEVEL[quality].detail); extra = makeExtra(); setDetail(1) }
    if (!on && extra) { extra.dispose(); extra = null }
    halo.material.map = extra ? extra.flare : flareTex
    light.color.set(on ? '#ffd8f6' : '#fff4e2'); m.glow.emissive.set(on ? '#ffd4ea' : '#ffffff'); m.glow.color.set(on ? '#d8cfe0' : '#8d8a86')
    m.black.color.set(on ? '#130d18' : '#050508'); m.gloss.color.set(on ? '#1b1222' : '#050507')
  }
  const LEVEL = { high: { detail: 1, min: 0.25 }, mid: { detail: 0.68, min: 0.6 }, low: { detail: 0.42, min: 0.9 } }
  function setQuality(q) {
    const l = LEVEL[q]; if (!l || q === quality) return
    quality = q; setDetail(l.detail)
    const scratch = new THREE.Group(), fresh = buildModel(scratch), rope = buildStrap(m), ropes = []
    rope.group.traverse((o) => o.isMesh && ropes.push(o))
    const swap = (to, from) => to.forEach((o, i) => {
      o.geometry.dispose()
      if (o.userData.full) { o.userData.full.dispose(); o.userData.bare.dispose(); Object.assign(o.userData, { full: from[i].userData.full, bare: from[i].userData.bare }); o.geometry = theme === 'y2k' ? o.userData.bare : o.userData.full }
      else o.geometry = from[i].geometry
    })
    swap(parts, fresh.parts); swap(strapMeshes, ropes); glass.rebuild()
    if (extra) { extra.dispose(); extra = null; extra = makeExtra(); halo.material.map = extra.flare }
    setDetail(1); shadows(l.min); fanOn.value = q === 'low' ? 0 : 1
  }

  // 閃光：一盞平常亮度 0 的燈（一直掛著，拍照時才不會重新編譯材質）加一片光暈
  const light = new THREE.PointLight('#fff4e2', 0, 9, 1.4); light.position.set(FLASH.x - 0.25, FLASH.y + 0.1, 1.75); inner.add(light)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, opacity: 0 }))
  halo.position.set(FLASH.x, FLASH.y, 0.62); halo.renderOrder = 20; inner.add(halo)
  const hn = new THREE.Vector3(), hv = new THREE.Vector3()
  halo.onBeforeRender = (r, s, cam) => { // 光暈不受遮擋，所以轉到背面時要自己收掉
    hn.set(0, 0, 1).transformDirection(inner.matrixWorld); hv.setFromMatrixPosition(cam.matrixWorld).sub(halo.getWorldPosition(new THREE.Vector3())).normalize()
    halo.material.color.setScalar(Math.max(0, Math.min(1, hn.dot(hv) * 3)))
  }

  // 載入時先把平常藏著的東西畫一次，第一次按快門、取景、印出才不會停下來編譯。
  // 做過之後，閃光燈沒亮時就整盞拿掉，全場景每個像素少算一盞燈
  let warmed = false
  // 閃光燈亮和不亮是兩套著色器，先一起送去編譯（不卡畫面），等好了再 warm()
  function precompile(renderer, scene, eye) {
    light.visible = true; renderer.compile(scene, eye); light.visible = false
    return renderer.compileAsync(scene, eye)
  }
  function warm(renderer, scene, eye) {
    const saved = []
    for (const root of [group, printer.card]) root.traverse((o) => { saved.push([o, o.visible, o.frustumCulled]); o.visible = o.userData.off || (o.material?.type === 'MeshBasicMaterial' && !o.material.map) ? o.visible : true; /* 點擊範圍和別套主題的零件維持看不見 */ o.frustumCulled = false })
    for (const on of [true, false]) { light.visible = on; renderer.render(scene, eye) }
    saved.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f })
    warmed = true; light.visible = false
  }

  const tmp = new THREE.Vector3()
  const at = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); group.add(o); return o }
  const anchors = { lens: at(LENS.x, LENS.y, 0.7), slot: at(0.79, HY, 0), screen: at(0.3, -0.07, -0.55) }
  const screen = { standby: idle.t }; m.screen.emissiveMap = idle.t
  mats.linkBend(strap.bendOut)
  const view = createViewfinder(renderer, inner), printer = createPrinter(renderer, inner)
  const hooks = { shutter: () => api.onShutter?.(), zoom: () => api.onZoom?.(view.getZoom()) }
  const play = createPlay({ view, hooks, inner, lens, dial, wheel, dot, button, eye, lids, iris, strap, light, halo, mats, anchor: anchors.lens, screen })
  const api = {
    group, anchors,
    onShutter: null, onZoom: null, // 總管掛上來
    card: printer.card, print: printer.print, refreshCard: printer.refresh, resetCard: printer.reset,
    setViewfinder: view.set, getCrop: view.getCrop, setRatio: view.setRatio, get cardSize() { return printer.size }, getZoom: view.getZoom,
    setZoom(z) { play.spinWheel(view.setZoom(z)) },
    setMode: play.setMode,
    setQuality, precompile, warm,
    getQuality: () => quality,
    setTheme(id) {
      const t = THEMES[id]; if (!t) return
      mats.setEnv(studio.get(id)); theme = id; strap.setTheme(t.charm); dress(id)
      m.body.color.set(t.body).multiplyScalar(id === 'sunset' ? 0.95 : 0.84); m.cap.color.set(t.cap).multiply(CAP[id]) // 主光很強，先壓一點才不會洗白
      for (const k of ['metal', 'polish', 'knurl']) m[k].color.set(t.metal).multiplyScalar(id === 'orchard' ? 1 : id === 'y2k' ? 0.78 : 0.62)
      mats.setCapEdge(...CAP_EDGE[id])
      m.metal.roughness = id === 'y2k' ? 0.17 : 0.34
      m.mark.color.set(id === 'island' ? t.body : t.button)
      const gold = id === 'orchard'
      m.crimp.color.set(gold ? t.strap[0] : t.metal); m.crimp.metalness = gold ? 0 : 1; m.crimp.roughness = gold ? 0.3 : 0.16
      mats.paintStrap(...t.strap); idle.paint(id); glass.setTheme(id)
    },
    // 傳 null 會回到關機的深色玻璃。圖的比例請用 2.76:1.79，才不會變形
    setScreenTexture(texture) { play.screen(texture ?? null) },
    pressShutter: play.pressShutter, press: play.press, drag: play.drag, release: play.release, hover: play.hover, state: play.state,
    update(dt, time) {
      printer.update(dt); view.update(dt); play.update(dt, time); extra?.update(time)
      if (warmed) light.visible = light.intensity > 0.05
      // 背面朝外看不到時不畫
      const front = inner.matrixWorld.elements[10] > 0.35 * group.getWorldScale(tmp).z
      wheel.visible = dot.visible = screenMesh.visible = !front; view.hide(front)
    },
    dispose() { extra?.dispose(); view.dispose(); printer.dispose(); [...parts, ...strapMeshes].forEach((o) => { o.geometry.dispose(); o.userData.full?.dispose(); o.userData.bare?.dispose() }); glass.dispose(); iris.dispose(); strap.dispose(); play.dispose(); idle.t.dispose(); flareTex.dispose(); halo.material.dispose(); light.dispose(); mats.dispose(); studio.dispose() },
  }
  return api
}

// 首頁的「手機」這一面，由「總管」分頁維護。第一次切過來才載入，不拖慢相機首頁。
// 自己的場景和鏡頭，跟相機共用同一個 renderer。照片只留在瀏覽器裡。
import * as THREE from 'three'
import { createPhone } from './phone/engine.js'
import { createPhoneUI } from './phone/ui.js'
import { createDecorating } from './phone-deco.js'

export const PHONES = [['a', '銀色未來機', 'linear-gradient(140deg,#fff,#b9c6da 45%,#2aa9e0)'], ['b', '透明果凍機', 'linear-gradient(140deg,#c8fff6,#14d2c4 50%,#ff8a3c)'], ['c', '銀粉辣妹機', 'linear-gradient(140deg,#fff,#f3c3d8 45%,#f0298c)']]
const VIEWS = { a: [[0.1, -0.42, -0.16], [0.02, -0.26, -0.08]], b: [[0.1, 0.42, -0.13], [0.02, 0.3, -0.17]], c: [[0.1, -0.44, -0.1], [0.06, -0.36, -0.2]] } // [闔上, 打開]
const CODES = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'end', Backspace: 'clr' }
const KEEP = 'postcard-phone', { lerp, clamp } = THREE.MathUtils

export const CSS = `
.ph{position:fixed;inset:0;pointer-events:none;z-index:3;font:600 15px/1.2 'LXGW WenKai TC','PingFang TC','Microsoft JhengHei',sans-serif;color:#1d1640;--edge:clamp(18px,2.5vw,44px)}
.ph[hidden],.ph.is-deco{display:none}.ph>*{pointer-events:auto}
.ph-tools{position:absolute;left:calc(var(--edge) + env(safe-area-inset-left));bottom:calc(var(--edge) + env(safe-area-inset-bottom));display:flex;gap:8px}
.ph button,.ph-pick span{font:inherit;color:inherit;border:0;border-radius:99px;background:rgb(255 255 255/.94);box-shadow:0 4px 14px rgb(20 20 60/.2);padding:.85em 1.2em;min-height:44px;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;transition:transform .15s}
.ph button:hover,.ph-pick:hover span{transform:translateY(-2px)}.ph button:active{transform:scale(.96)}
.ph .ph-fold{background:#1d1640;color:#fff}
.ph-pick{position:relative}.ph-pick input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;font-size:0}
.ph-models{position:absolute;right:calc(var(--edge) + env(safe-area-inset-right));bottom:calc(var(--edge) + env(safe-area-inset-bottom));margin:0;padding:0;border:0;display:flex;gap:10px;align-items:center;min-height:44px}
.ph-models label{position:relative;width:36px;height:36px;border-radius:50%;cursor:pointer}.ph-models input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.ph-models i{position:absolute;inset:0;pointer-events:none;border-radius:50%;background:var(--c);box-shadow:0 3px 10px rgb(0 0 0/.25);transition:box-shadow .25s,transform .25s}
.ph-models input:checked+i{box-shadow:0 0 0 4px #fff,0 0 0 6px #1d1640;transform:scale(.9)}
.ph input:focus-visible+i,.ph input:focus-visible+span,.ph button:focus-visible{outline:3px solid #1d1640;outline-offset:6px}
@media(max-width:480px){.ph{font-size:14px}.ph-tools{gap:6px}.ph button,.ph-pick span{padding:.7em .95em}.ph-models{gap:9px}.ph-models label{width:30px;height:30px}}
@media(prefers-reduced-motion:reduce){.ph *{transition:none!important}}`

const toneFor = (id) => (id === 'a' ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping)
const read = () => { try { return JSON.parse(localStorage.getItem(KEEP)) ?? {} } catch { return {} } }

export async function createPhoneStage({ renderer, quality = 'high', photos = async () => [], now, onBusy }) {
  const kept = read(), keep = (o) => { try { localStorage.setItem(KEEP, JSON.stringify(Object.assign(kept, o))) } catch { /* 無痕模式存不了就算了 */ } }
  const root = document.createElement('div'); root.className = 'ph'; root.hidden = true
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(28, 1, 0.1, 100), rig = new THREE.Group()
  const phone = createPhone({ renderer, model: VIEWS[kept.model] ? kept.model : 'c', quality, toneFor, active: () => !root.hidden })
  scene.add(rig, phone.lights, phone.backdrop); rig.add(phone.group); await phone.ready
  const ui = createPhoneUI({ skin: phone.modelId }); await ui.ready; ui.setState('idle', { now })
  phone.onKey = (k) => ui.key(k)

  // —— 按鈕 ——
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  root.innerHTML = `<div class="ph-tools"><button type="button" class="ph-fold">打開</button><label class="ph-pick"><input type="file" accept="image/*" aria-label="放照片當桌布"><span>放照片</span></label><button type="button" class="ph-deco">裝飾</button></div><fieldset class="ph-models" aria-label="換手機">${PHONES.map(([id, name, c]) => `<label title="${name}" style="--c:${c}"><input type="radio" name="ph-model" value="${id}" aria-label="${name}"><i></i></label>`).join('')}</fieldset>`
  document.body.append(root)
  const fold = root.querySelector('.ph-fold'), file = root.querySelector('input[type=file]'), radios = [...root.querySelectorAll('[type=radio]')]
  const mark = (id) => radios.forEach((r) => { r.checked = r.value === id }); mark(phone.modelId)
  phone.onOpen = (yes) => { fold.textContent = yes ? '闔上' : '打開' }
  fold.onclick = () => phone.setOpen(!phone.opening)
  const setModel = async (id) => { mark(id); try { if (await phone.setModel(id)) keep({ model: id }) } catch (e) { console.warn('這支手機沒載成功', e); mark(phone.modelId) } }
  radios.forEach((r) => { r.onchange = () => r.checked && setModel(r.value) })

  // 裝飾：先闔上、轉到正面，面板收起來才恢復平常的操作
  const deco = createDecorating({ renderer, onDone() { root.classList.remove('is-deco'); onBusy?.(false) } }); deco.attach(phone.model, phone.modelId); deco.setQuality(quality)
  phone.onModel = (model, id) => deco.attach(model, id)
  root.querySelector('.ph-deco').onclick = () => { phone.setOpen(false); goal.set(0, 0); root.classList.add('is-deco'); onBusy?.(true); deco.show() }

  // 相簿：自己放的照片在前，印過的明信片在後。明信片只會在相機那面增加，切過來時讀一次就好
  let own = [], cards = [], asked = 0, reading = 0
  async function refresh() { const id = ++asked, list = await photos().catch(() => []); if (id !== asked) return; cards = list; ui.setState(ui.state, { photos: [...own, ...cards] }) }
  async function setPhoto(blob) {
    const id = ++reading, b = await createImageBitmap(blob, { imageOrientation: 'from-image' }); if (id !== reading) return b.close()
    const k = Math.min(1, 512 / Math.max(b.width, b.height))
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); c.getContext('2d', { willReadFrequently: true }).drawImage(b, 0, 0, c.width, c.height); b.close()
    own = [c, ...own].slice(0, 12); ui.setState('idle', { photo: c, photos: [...own, ...cards] }); phone.setOpen(true)
  }
  async function putPhoto(f) { const text = file.nextElementSibling; try { await setPhoto(f) } catch { text.textContent = '打不開，換一張'; setTimeout(() => { text.textContent = '放照片' }, 2500) } }
  file.onchange = () => { const f = file.files[0]; file.value = ''; if (f) putPhoto(f) }

  // —— 指標：點蓋子開合，從蓋子起拖是轉手機；其他零件按下就反應 ——
  const turn = new THREE.Vector2(), goal = new THREE.Vector2(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  let held = null, keyboard = null, idle = 0
  const lift = () => (deco.el.offsetHeight || 190) / innerHeight / 2 // 面板佔掉的高度，畫面往上移一半
  const cast = (x, y) => { ndc.set(x, y); ray.setFromCamera(ndc, eye); return ray.ray }
  const letGo = () => { held = keyboard = null; phone.release() }
  addEventListener('keydown', (e) => {
    if (root.hidden || deco.open || e.altKey || e.ctrlKey || e.metaKey || held || document.querySelector('dialog[open]') || (e.target.matches?.('button,input') && (e.key === 'Enter' || e.key.startsWith('Arrow')))) return
    const k = CODES[e.key] ?? (/^[0-9*#]$/.test(e.key) ? e.key : null); if (!k) return
    e.preventDefault(); if (phone.press(k)) keyboard = e.code
  })
  addEventListener('keyup', (e) => { if (keyboard === e.code) letGo() })

  let skin = null, level = quality, time = 0, bench = 0, benched = false
  function shadows() { renderer.shadowMap.enabled = level !== 'low' }
  function tone() { renderer.toneMapping = toneFor(phone.visibleId) }
  const api = {
    phone, ui, scene, eye, setModel, setPhoto: putPhoto,
    show() { root.hidden = false; tone(); shadows(); refresh(); api.resize() },
    hide() { deco.hide(); root.hidden = true; letGo() },
    resize() { eye.aspect = innerWidth / innerHeight; eye.clearViewOffset(); eye.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (0.045 + bench * lift()), innerWidth, innerHeight); eye.updateProjectionMatrix() },
    setQuality(q) { level = q; phone.setQuality(q); deco.setQuality(q); if (!root.hidden) shadows() },
    down(x, y) { if (held) return; if (keyboard) letGo(); const r = cast(x, y); if (deco.open) { held = { x, y, tx: goal.x, ty: goal.y, deco: true, hit: deco.down(r, x * eye.aspect, y) }; return 'deco' } const lid = phone.partAt(r) === 'lid'; held = { x, y, tx: goal.x, ty: goal.y, lid, hit: !lid && phone.press(r) }; return held.hit ? 'part' : lid ? 'lid' : 'orbit' },
    move(x, y) {
      const r = cast(x, y); if (deco.open && !held) return 'crosshair'; if (!held) return phone.hover(r) ? 'pointer' : 'grab'
      const dx = (x - held.x) * eye.aspect / 2, dy = (y - held.y) / 2 // 以畫面高度為 1
      if (held.deco) { if (!deco.move(r, x * eye.aspect, y) && Math.hypot(dx, dy) > 0.012) goal.set(clamp(held.tx + dx * 3, -0.9, 0.9), clamp(held.ty - dy * 3, -0.6, 0.6)); return held.hit ? 'grabbing' : 'crosshair' }
      if (held.hit) phone.drag(r, dx, dy)
      else if (!held.lid || Math.hypot(dx, dy) > 0.012) { held.lid = false; goal.set(held.tx + dx * 6, clamp(held.ty - dy * 4.5, -1.3, 1.3)) }
      return 'grabbing'
    },
    up(ok = true) { if (held?.deco) { deco.up(ray.ray, ok); held = null; return } if (held?.lid && ok) phone.setOpen(!phone.opening); letGo() },
    update(dt) {
      time += dt; idle = held ? 0 : idle + dt
      if (idle > 6 && !deco.open) { goal.x += (Math.round(goal.x / (Math.PI * 2)) * Math.PI * 2 - goal.x) * Math.min(1, dt * 1.5); goal.y -= goal.y * Math.min(1, dt * 1.5) } // 放著不動就慢慢轉回正面
      turn.lerp(goal, 1 - Math.exp(-12 * dt))
      phone.update(dt, time); deco.update(time)
      bench += ((deco.open ? 1 : 0) - bench) * (1 - Math.exp(-7 * dt)); if (bench > 0.001 || benched) { benched = bench > 0.001; api.resize() } // 裝飾時讓出面板的位置
      const id = phone.visibleId, [a, b] = VIEWS[id], k = clamp(phone.openness, 0, 1), changed = skin !== id
      if (changed) { skin = id; ui.setSkin(id); if (!root.hidden) tone() }
      rig.rotation.set(lerp(a[0], b[0], k) + turn.y, lerp(a[1], b[1], k) + turn.x + Math.sin(time * 0.7) * 0.03, lerp(a[2], b[2], k), 'ZXY'); rig.position.y = Math.sin(time * 1.1) * 0.03
      const reach = phone.antennaExtension * (1 - k); eye.position.z = (9.8 + 0.9 * reach) * Math.max(1, lerp(0.66, 0.54, k) / eye.aspect) * (eye.aspect < 1 ? 1.06 : lerp(1.04, 1.13, k)) * (1 + bench * (1 / (1 - lift() * 2) - 1) * 0.72)
      const drawn = ui.update(dt); if (changed || drawn & 1) phone.setScreen(ui.main); if (changed || drawn & 2) phone.setOuterScreen(ui.outer)
    },
    render() { // 相機那面自己管影子和統計，這裡借用完要還回去
      const s = renderer.shadowMap, auto = s.autoUpdate; s.autoUpdate = true; renderer.info.reset(); renderer.render(scene, eye); s.autoUpdate = auto
    },
  }
  api.update(0)
  return api
}

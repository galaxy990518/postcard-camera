// 首頁的「手機」這一面，由「總管」分頁維護。第一次切過來才載入，不拖慢相機首頁。
// 自己的場景和鏡頭，跟相機共用同一個 renderer。照片只留在瀏覽器裡。
import * as THREE from 'three'
import { createPhone } from './phone/engine.js'
import { createPhoneUI } from './phone/ui.js'
import { createDecorating } from './phone-deco.js'
import { createPhoneSound } from './phone-sound.js'
import { createSharing } from './phone-share.js'

export const PHONES = [['a', '銀色未來機', 'linear-gradient(140deg,#fff,#b9c6da 45%,#2aa9e0)'], ['b', '透明果凍機', 'linear-gradient(140deg,#c8fff6,#14d2c4 50%,#ff8a3c)'], ['c', '銀粉辣妹機', 'linear-gradient(140deg,#fff,#f3c3d8 45%,#f0298c)']]
const VIEWS = { a: [[0.1, -0.42, -0.16], [0.02, -0.26, -0.08]], b: [[0.1, 0.42, -0.13], [0.02, 0.3, -0.17]], c: [[0.1, -0.44, -0.1], [0.06, -0.36, -0.2]] } // [闔上, 打開]
const CODES = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'end', Backspace: 'clr' }
const TOUCH = matchMedia('(pointer: coarse)').matches // 手機、平板：不預載另外兩支，模型用中等
const fitted = (q) => (TOUCH && q === 'high' ? 'mid' : q)
const FAST = new Set(['game', 'rhythm', 'stars'])
const KEEP = 'postcard-phone', { lerp, clamp } = THREE.MathUtils

export const CSS = `
.ph{position:fixed;inset:0;pointer-events:none;z-index:3;font:600 15px/1.2 'LXGW WenKai TC','PingFang TC','Microsoft JhengHei',sans-serif;color:#1d1640;--edge:clamp(18px,2.5vw,44px)}
.ph[hidden],.ph.is-deco{display:none}.ph>*{pointer-events:auto}
.ph-tools{position:absolute;left:calc(var(--edge) + env(safe-area-inset-left));bottom:calc(var(--edge) + env(safe-area-inset-bottom));display:flex;gap:8px}
.ph button,.ph-pick span{font:inherit;color:inherit;border:0;border-radius:99px;background:rgb(255 255 255/.94);box-shadow:0 4px 14px rgb(20 20 60/.2);padding:.85em 1.2em;min-height:44px;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;transition:transform .15s}
.ph button:hover,.ph-pick:hover span{transform:translateY(-2px)}.ph button:active{transform:scale(.96)}
.ph .ph-share{position:absolute;right:calc(var(--edge) + env(safe-area-inset-right));top:calc(18px + env(safe-area-inset-top))}
.ph .ph-fold{background:#1d1640;color:#fff}
.ph-pick{position:relative}.ph-pick input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;font-size:0}
.ph-models{position:absolute;right:calc(var(--edge) + env(safe-area-inset-right));bottom:calc(var(--edge) + env(safe-area-inset-bottom));margin:0;padding:0;border:0;display:flex;gap:10px;align-items:center;min-height:44px}
.ph-models label{position:relative;width:36px;height:36px;border-radius:50%;cursor:pointer}.ph-models input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.ph-models i{position:absolute;inset:0;pointer-events:none;border-radius:50%;background:var(--c);box-shadow:0 3px 10px rgb(0 0 0/.25);transition:box-shadow .25s,transform .25s}
.ph-models input:checked+i{box-shadow:0 0 0 4px #fff,0 0 0 6px #1d1640;transform:scale(.9)}
.ph input:focus-visible+i,.ph input:focus-visible+span,.ph button:focus-visible{outline:3px solid #1d1640;outline-offset:6px}
@keyframes ph-spin{to{transform:rotate(1turn)}}.ph-wait{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;display:flex;align-items:center;gap:.6em;background:#1d1640;color:#fff;border-radius:99px;padding:.8em 1.3em}.ph-wait[hidden]{display:none}.ph-wait i{width:16px;height:16px;border-radius:50%;border:3px solid rgb(255 255 255/.3);border-top-color:#fff;animation:ph-spin .8s linear infinite}
.ph>.ph-tip{position:absolute;left:50%;bottom:calc(var(--edge) + 72px + env(safe-area-inset-bottom));transform:translateX(-50%);margin:0;white-space:nowrap;background:rgb(255 255 255/.94);border-radius:99px;padding:.7em 1.1em;pointer-events:none}.ph-tip[hidden]{display:none}
@media(max-width:480px){.ph{font-size:14px}.ph-tools{gap:6px}.ph button,.ph-pick span{padding:.7em .95em}.ph-models{gap:9px}.ph-models label{width:30px;height:30px}}
@media(prefers-reduced-motion:reduce){.ph *{transition:none!important}}`

const toneFor = (id) => (id === 'a' ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping)
const read = () => { try { return JSON.parse(localStorage.getItem(KEEP)) ?? {} } catch { return {} } }

export async function createPhoneStage({ renderer, quality = 'high', photos = async () => [], now, onBusy, onLeave, onFit }) {
  const kept = read(), keep = (o) => { try { localStorage.setItem(KEEP, JSON.stringify(Object.assign(kept, o))) } catch { /* 無痕模式存不了就算了 */ } }
  let idle = 0
  const root = document.createElement('div'); root.className = 'ph'; root.hidden = true
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(28, 1, 0.1, 100), rig = new THREE.Group()
  const phone = createPhone({ renderer, model: VIEWS[kept.model] ? kept.model : 'c', quality: fitted(quality), toneFor, active: () => !root.hidden, calm: () => idle > 3, preload: !TOUCH })
  scene.add(rig, phone.lights, phone.backdrop); rig.add(phone.group); await phone.ready
  const ui = createPhoneUI({ skin: phone.modelId }); await ui.ready; ui.setState('idle', { now })
  // 鍵會馬上沉下去，但放開手指或按滿 0.16 秒才算數：手指其實是要滑動轉手機時，不會誤按
  const buzz = (ms) => { if (TOUCH) navigator.vibrate?.(ms) }
  phone.onKey = (k) => { buzz(8); if (held && !FAST.has(ui.state)) { held.key = k; held.wait = TOUCH ? 0.16 : 0.05 } else { if (held) held.key = null; ui.key(k) } } // 玩遊戲時按下就算
  const sound = createPhoneSound(); ui.onSound = (type, data) => sound.play(type, data)
  // 選檔案、換頁要等手指放開才做，瀏覽器才准
  let errand = null
  const act = (what) => { if (what === 'photo') file.click(); else if (what === 'deco') openDeco(); else if (what === 'camera') onLeave?.() }
  // 螢幕裡發生的事，讓整支手機一起反應
  let ringing = false, sparkle = 0
  const pop = (kind, power, rest = 0) => { if (root.hidden || deco.open || time < sparkle) return; sparkle = time + rest; phone.burst(kind, { power }) }
  ui.onEvent = (type, data) => {
    if (type === 'ring') { ringing = true; phone.ring(true); buzz([180, 120, 180]) } else if (type === 'ringEnd') { ringing = false; phone.ring(false) }
    else if (type === 'beat') { if (data > 0 && data % 5 === 0) pop('note', 0.6) }
    else if (type === 'score') pop('star', 0.35, 0.5)
    else if (type === 'love') { pop('heart', 0.8, 0.3); buzz(12) }
    else if (type === 'firework') pop('firework', 1, 1)
  }
  ui.onAction = (what) => { if (held) errand = what; else act(what) }

  // —— 按鈕 ——
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  root.innerHTML = `<div class="ph-tools"><button type="button" class="ph-fold">打開</button><label class="ph-pick"><input type="file" accept="image/*" aria-label="放照片當桌布"><span>放照片</span></label><button type="button" class="ph-deco">裝飾</button></div><fieldset class="ph-models" aria-label="換手機">${PHONES.map(([id, name, c]) => `<label title="${name}" style="--c:${c}"><input type="radio" name="ph-model" value="${id}" aria-label="${name}"><i></i></label>`).join('')}</fieldset><button type="button" class="ph-share">分享</button><p class="ph-wait" role="status" hidden><i></i>準備中</p><p class="ph-tip"${kept.tip ? ' hidden' : ''}>往上滑，打開手機</p>`
  document.body.append(root)
  const tip = root.querySelector('.ph-tip'), learned = () => { if (!tip.hidden) { tip.hidden = true; keep({ tip: 1 }) } }
  const fold = root.querySelector('.ph-fold'), file = root.querySelector('input[type=file]'), radios = [...root.querySelectorAll('[type=radio]')]
  const mark = (id) => radios.forEach((r) => { r.checked = r.value === id }); mark(phone.modelId)
  phone.onOpen = (yes) => { fold.textContent = yes ? '闔上' : '打開'; buzz(14); ui.poke(yes ? 'open' : 'close'); if (yes) learned() }
  fold.onclick = () => phone.setOpen(!phone.opening)
  // 還沒載過的那支要等一下：先讓「準備中」畫出來再開始
  const wait = root.querySelector('.ph-wait'), loaded = new Set([phone.modelId])
  const setModel = async (id) => { mark(id); const fresh = !loaded.has(id) && !phone.preloaded; if (fresh) { wait.hidden = false; await new Promise((ok) => setTimeout(ok, 60)) } try { if (await phone.setModel(id)) { keep({ model: id }); loaded.add(id) } } catch (e) { console.warn('這支手機沒載成功', e); mark(phone.modelId) } finally { if (fresh) wait.hidden = true } }
  radios.forEach((r) => { r.onchange = () => r.checked && setModel(r.value) })

  // 裝飾：先闔上、轉到正面，面板收起來才恢復平常的操作
  const deco = createDecorating({ renderer, phone, onTab: (t) => { if (t === 'gems') phone.setOpen(false); if (t === 'charm') phone.setOpen(false) }, onPart: (p) => { if (p === 'keys' || p === 'nav') phone.setOpen(true) }, onShare: () => share.show(), onDone() { root.classList.remove('is-deco'); onBusy?.(false) } }); deco.attach(phone.model, phone.modelId); deco.setQuality(fitted(quality))
  phone.onModel = (model, id) => deco.attach(model, id)
  const share = createSharing({ renderer, scene, rig, phone, before() { letGo(); sound.stop(); spin.set(0, 0); phone.ring(false); if (ui.state !== 'idle') ui.key('end'); ui.update(0.5); phone.setScreen(ui.main); phone.setOuterScreen(ui.outer) }, after() { onFit?.(); api.resize(); fold.textContent = phone.opening ? '闔上' : '打開'; idle = 0 } })
  root.querySelector('.ph-share').onclick = () => share.show()
  const openDeco = () => { phone.setOpen(false); goal.set(0, 0); root.classList.add('is-deco'); onBusy?.(true); sound.stop(); deco.show() }
  root.querySelector('.ph-deco').onclick = openDeco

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
  let held = null, keyboard = null
  const lift = () => (deco.el.offsetHeight || 190) / innerHeight / 2 // 面板佔掉的高度，畫面往上移一半
  const cast = (x, y) => { ndc.set(x, y); ray.setFromCamera(ndc, eye); return ray.ray }
  const letGo = () => { if (held?.kind === 'fold') phone.fold.release(0); held = keyboard = null; phone.release() }
  // 手指比鍵大：沒點準時，找半根手指以內最近的鍵
  const reach = () => (TOUCH ? 26 : 5) / innerHeight * 2 * Math.tan(eye.fov * Math.PI / 360) * eye.position.z
  // 搖一搖：一秒內左右來回三次
  let edge = 0, side = 0, flips = []
  const shaking = (x) => {
    if (!side) { edge = x; side = 1 }
    if ((x - edge) * side > 0) edge = x
    else if (Math.abs(x - edge) > 0.05) { side = -side; edge = x; flips = [...flips.filter((t) => time - t < 1), time]; if (flips.length >= 3) { flips = []; phone.shake(1); ui.poke('shake'); buzz([20, 40, 20]) } }
  }
  const spin = new THREE.Vector2(), was = new THREE.Vector2()
  addEventListener('keydown', (e) => {
    if (root.hidden || deco.open || e.altKey || e.ctrlKey || e.metaKey || held || document.querySelector('dialog[open]') || (e.target.matches?.('button,input') && (e.key === 'Enter' || e.key.startsWith('Arrow')))) return
    const k = CODES[e.key] ?? (/^[0-9*#]$/.test(e.key) ? e.key : null); if (!k) return
    e.preventDefault(); if (phone.press(k)) keyboard = e.code
  })
  addEventListener('keyup', (e) => { if (keyboard === e.code) letGo() })

  let skin = null, level = fitted(quality), frame = 0, lastOpen = -1, time = 0, bench = 0, benched = false
  function shadows() { renderer.shadowMap.enabled = level !== 'low' }
  function tone() { renderer.toneMapping = toneFor(phone.visibleId) }
  const api = {
    phone, ui, scene, eye, share, setModel, get capturing() { return share.active }, setPhoto: putPhoto,
    show() { root.hidden = false; tone(); shadows(); refresh(); api.resize(); if (ringing) phone.ring(true) },
    hide() { sound.stop(); phone.ring(false); errand = null; spin.set(0, 0); deco.hide(); root.hidden = true; letGo() },
    resize() { eye.aspect = innerWidth / innerHeight; eye.clearViewOffset(); eye.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (0.045 + bench * lift()), innerWidth, innerHeight); eye.updateProjectionMatrix() },
    setQuality(q) { q = fitted(q); level = q; phone.setQuality(q); deco.setQuality(q); if (!root.hidden) shadows() },
    down(x, y) { if (held) return; if (keyboard) letGo(); const r = cast(x, y); if (deco.open) { held = { x, y, tx: goal.x, ty: goal.y, deco: true, hit: deco.down(r, x * eye.aspect, y) }; return 'deco' } 
      side = 0; flips = []; spin.set(0, 0); held = { x, y, sx: x, sy: y, tx: goal.x, ty: goal.y, fold: phone.openness, speed: 0, at: time }
      held.spot = phone.screenAt(r)
      if (held.spot?.slot === 'main') { held.kind = 'screen'; if (ui.state === 'rhythm' || ui.state === 'stars') held.swiped = ui.tap(held.spot.u, held.spot.v) } // 節奏遊戲要按下就算
      else if (phone.partAt(r) === 'lid') held.kind = 'lid'
      else held.kind = phone.press(r, { reach: reach() }) ? 'part' : 'orbit'
      return held.kind
    },
    move(x, y) {
      const r = cast(x, y); if (deco.placing && !held) return 'crosshair'; if (!held) return phone.hover(r) ? 'pointer' : 'grab'
      const dx = (x - held.x) * eye.aspect / 2, dy = (y - held.y) / 2 // 以畫面高度為 1
      if (held.deco) { if (!deco.move(r, x * eye.aspect, y) && Math.hypot(dx, dy) > 0.012) goal.set(clamp(held.tx + dx * 3, -0.9, 0.9), clamp(held.ty - dy * 3, -0.6, 0.6)); return held.hit ? 'grabbing' : 'crosshair' }
      const far = Math.hypot(dx, dy) > (TOUCH ? 0.014 : 0.01), tall = Math.abs(dy) > Math.abs(dx)
      const turning = () => { held.kind = 'orbit'; held.x = x; held.y = y; held.tx = goal.x; held.ty = goal.y } // 從現在的位置接手，不會跳一下
      if (held.kind === 'part') { if (held.key === undefined) phone.drag(r, dx, dy); else if (far) { held.key = held.wait > 0 ? null : held.key; held.wait = 0; phone.release(); turning() } } // 吊飾、天線跟著手；鍵上滑動就變成轉手機
      else if (held.kind === 'lid' && far) { if (tall) { held.kind = 'fold'; held.fold = phone.openness; phone.fold.grab() } else turning() }
      else if (held.kind === 'screen' && far) {
        if (ui.state === 'idle') { if (tall) { held.kind = 'fold'; held.fold = phone.openness; phone.fold.grab() } else turning() }
        else { const mx = (x - held.sx) * eye.aspect / 2, my = (y - held.sy) / 2; held.swiped = true; if (Math.hypot(mx, my) > 0.035) { held.sx = x; held.sy = y; ui.swipe(Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left') : my > 0 ? 'up' : 'down') } } // 不用放手就能連續滑
      }
      if (held.kind === 'fold') { const k = clamp(held.fold + dy * 2.6, 0, 1), span = Math.max(0.008, (performance.now() - (held.clock ?? 0)) / 1000); held.speed = held.clock ? lerp(held.speed, (k - (held.k ?? k)) / span, 0.5) : 0; held.clock = performance.now(); held.k = k; phone.fold.move(k) }
      else if (held.kind === 'orbit') { const ox = (x - held.x) * eye.aspect / 2, oy = (y - held.y) / 2; goal.set(held.tx + ox * 6, clamp(held.ty - oy * 4.5, -1.3, 1.3)); shaking(ox) }
      return 'grabbing'
    },
    up(ok = true) { if (held?.deco) { deco.up(ray.ray, ok); held = null; return } 
      const h = held; if (!h) return letGo()
      sound.wake()
      if (h.kind === 'fold') { held = null; phone.fold.release(ok && performance.now() - (h.clock ?? 0) < 90 ? h.speed : 0); return } // 停住才放手就只看位置
      if (h.kind === 'orbit' && !ok) spin.set(0, 0)
      if (ok && h.kind === 'lid') phone.setOpen(!phone.opening)
      letGo()
      if (ok && h.wait > 0 && h.key) ui.key(h.key)
      if (ok && h.kind === 'screen' && !h.swiped) { if (ui.tap(h.spot.u, h.spot.v)) buzz(8) }
      if (errand) { const what = errand; errand = null; if (ok) act(what) }
    },
    update(dt) {
      if (share.active) return // 正在做卡片，畫面借給它用
      time += dt; idle = held ? 0 : idle + dt
      if (idle > 6 && !deco.open) { goal.x += (Math.round(goal.x / (Math.PI * 2)) * Math.PI * 2 - goal.x) * Math.min(1, dt * 1.5); goal.y -= goal.y * Math.min(1, dt * 1.5) } // 放著不動就慢慢轉回正面
      if (held?.wait > 0 && (held.wait -= dt) <= 0) { held.wait = 0; ui.key(held.key) }
      if (held?.kind === 'orbit') { if (dt > 0) spin.lerp(was.subVectors(goal, was).divideScalar(dt), 0.4).clampLength(0, 9) } // 放手後順著甩出去
      else if (!held) { goal.addScaledVector(spin, dt); goal.y = clamp(goal.y, -1.3, 1.3); spin.multiplyScalar(Math.exp(-4.5 * dt)) }
      was.copy(goal)
      turn.lerp(goal, 1 - Math.exp(-(held?.kind === 'orbit' ? 32 : 14) * dt)) // 按著時緊跟手指
      phone.update(dt, time); deco.update(time)
      bench += ((deco.open ? 1 : 0) - bench) * (1 - Math.exp(-7 * dt)); if (bench > 0.001 || benched) { benched = bench > 0.001; api.resize() } // 裝飾時讓出面板的位置
      const id = phone.visibleId, [a, b] = VIEWS[id], k = clamp(phone.openness, 0, 1), changed = skin !== id
      if (changed) { skin = id; ui.setSkin(id); if (!root.hidden) tone() }
      rig.rotation.set(lerp(a[0], b[0], k) + turn.y, lerp(a[1], b[1], k) + turn.x + Math.sin(time * 0.7) * 0.03, lerp(a[2], b[2], k), 'ZXY'); rig.position.y = Math.sin(time * 1.1) * 0.03
      const reach = phone.antennaExtension * (1 - k), stood = () => eye.position.z / (1 + bench * (1 / (1 - lift() * 2) - 1) * 0.95); eye.position.z = (9.8 + 0.9 * reach) * Math.max(1, lerp(0.66, 0.5, k) / eye.aspect) * (eye.aspect < 1 ? lerp(1.06, 1.01, k) : lerp(1.04, 1.13, k)) * (1 + bench * (1 / (1 - lift() * 2) - 1) * 0.95)
      // 面板打開時鏡頭會退後、往上移，背景板跟著放大下移，看起來就停在原地
      const far = 1 + (eye.position.z / stood() - 1) * eye.position.z / (eye.position.z + 6); phone.backdrop.scale.setScalar(bench > 0.001 ? far : 1); phone.backdrop.position.y = -bench * lift() * 2 * Math.tan(eye.fov * Math.PI / 360) * (eye.position.z + 6)
      const drawn = deco.open && !changed ? 0 : ui.update(dt); if (changed || drawn & 1) phone.setScreen(ui.main); if (changed || drawn & 2) phone.setOuterScreen(ui.outer)
    },
    render() {
      if (share.active) return
      // 相機那面自己管影子和統計，這裡借用完要還回去
      const s = renderer.shadowMap, auto = s.autoUpdate, busy = held || phone.openness !== lastOpen || idle < 1; lastOpen = phone.openness
      s.autoUpdate = false; if (frame++ % (busy ? (TOUCH ? 2 : 1) : 3) === 0) s.needsUpdate = true // 沒在動時影子每三張算一次就好
      renderer.info.reset(); renderer.render(scene, eye); s.autoUpdate = auto
    },
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) sound.stop() })
  api.update(0)
  return api
}

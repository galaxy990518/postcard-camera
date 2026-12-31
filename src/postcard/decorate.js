// 貼貼紙的畫面：明信片攤平放大，點貼紙就貼上去；可以拖、兩指縮放旋轉、拉右下角的把手
import { THEMES, DEFAULT_THEME } from '../themes.js'
import { LIBRARY, WORDS, sprite, loadMine, listMine, addMine, removeMine, isHidden, forgetWords } from './stickers.js'

const MAX = 40, clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const CSS = `
.ps{--ink:#1d1640;position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:none;color:var(--ink);font:700 15px/1.2 'Archivo Black','LXGW WenKai TC','PingFang TC','Microsoft JhengHei','Noto Sans TC',system-ui,sans-serif;font-synthesis:none;user-select:none;-webkit-user-select:none;overscroll-behavior:none}
.ps *{box-sizing:border-box}.ps [hidden]{display:none!important}.ps::backdrop{background:none}
.ps[open]{display:grid;grid-template:auto minmax(0,1fr)/minmax(0,1fr) clamp(280px,25vw,380px);background:radial-gradient(120% 120% at 30% 0,rgb(255 255 255/.32),transparent 50%),color-mix(in srgb,var(--sw) 74%,#1c0b4a);animation:ps-in .25s}@keyframes ps-in{from{opacity:0}}
.ps-top{grid-column:1;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:calc(16px + env(safe-area-inset-top)) 22px 0 calc(22px + env(safe-area-inset-left))}
.ps-top p{margin:0;background:#fff;border-radius:99px;padding:.62em 1.1em .68em;box-shadow:0 .4em 1em -.4em rgb(0 0 0/.4)}
.ps button{font:inherit;color:inherit;border:0;margin:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.ps-b{display:inline-flex;align-items:center;gap:.45em;min-height:44px;padding:0 1.15em;border-radius:99px;background:#fff;box-shadow:0 .5em 1.1em -.45em rgb(0 0 0/.45);white-space:nowrap;transition:transform .25s cubic-bezier(.3,1.7,.5,1)}
.ps-b:hover{transform:translateY(-2px)}.ps-b:active{transform:scale(.95)}.ps .ps-b.main{background:var(--btn);color:var(--btn-ink);font-size:17px;padding:0 1.5em}
.ps button:focus-visible,.ps-s:focus-visible{outline:4px solid #fff;outline-offset:2px;box-shadow:0 0 0 7px var(--ink)}
.ps svg{width:1.2em;height:1.2em;flex:none;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.ps-stage{grid-column:1;position:relative;min-height:0;touch-action:none;display:grid;place-items:center}
.ps-card{position:relative;box-shadow:0 2px 3px rgb(0 0 0/.25),0 1.6em 3em -.8em rgb(0 0 0/.6)}
.ps-card>canvas{display:block;width:100%;height:100%}
.ps-clip{position:absolute;inset:0;overflow:hidden}
.ps-s{position:absolute;padding:0;transform:translate(-50%,-50%) rotate(var(--r));cursor:grab;filter:drop-shadow(0 3px 4px rgb(30 8 70/.32));touch-action:none}.ps-s:active{cursor:grabbing}
.ps-s canvas{display:block;width:100%;height:100%;pointer-events:none}.ps-s.new canvas{animation:ps-pop .4s cubic-bezier(.3,1.7,.5,1)}@keyframes ps-pop{from{transform:scale(.2) rotate(-25deg);opacity:0}}
.ps-box{position:absolute;transform:translate(-50%,-50%) rotate(var(--r));border:2.5px dashed #fff;border-radius:10px;pointer-events:none;filter:drop-shadow(0 0 2px rgb(30 8 70/.9))}.ps-box[hidden]{display:none}
.ps-box button{position:absolute;width:44px;height:44px;padding:0;background:none;display:grid;place-items:center;pointer-events:auto;touch-action:none}
.ps-box button::before{content:'';position:absolute;inset:6px;border-radius:50%;background:#fff}.ps-box button svg{position:relative;width:18px;height:18px}
.ps-box .turn{right:-23px;bottom:-23px;cursor:nwse-resize}.ps-box .kill{left:-23px;top:-23px;color:#d3103a}
.ps-tools{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:8px;z-index:2}.ps-tools[hidden]{display:none}
.ps-tray{grid-column:2;grid-row:1/3;background:#fff;border-radius:26px 0 0 26px;padding:18px calc(16px + env(safe-area-inset-right)) 18px 18px;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:12px;box-shadow:-1em 0 2.4em -1em rgb(0 0 0/.4)}
.ps-tray h3{margin:4px 0 0;font:inherit}.ps-tray small{font:600 13px/1.5 'LXGW WenKai TC','PingFang TC','Microsoft JhengHei',sans-serif;color:#5d5678}
.ps-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.ps-pick{position:relative;aspect-ratio:1;padding:6px;border-radius:16px;background:linear-gradient(160deg,#dcd3ff,#c4e9ff);display:grid;place-items:center;transition:transform .25s cubic-bezier(.3,1.7,.5,1)}
.ps-pick:hover{transform:scale(1.07)}.ps-pick:active{transform:scale(.92)}.ps-pick canvas{max-width:100%;max-height:100%;min-width:0;min-height:0;object-fit:contain;pointer-events:none}
.ps-own{position:relative;display:grid}.ps-own .x{position:absolute;right:-5px;top:-5px;width:28px;height:28px;padding:0;border-radius:50%;background:#1d1640;color:#fff;display:grid;place-items:center}.ps-own .x svg{width:12px;height:12px;stroke-width:3.4}
.ps-up{width:100%;justify-content:center;background:var(--btn)!important;color:var(--btn-ink)!important}
.ps-msg{position:absolute;left:50%;top:calc(76px + env(safe-area-inset-top));transform:translateX(-50%);margin:0;background:#fff;border-radius:1.4em;padding:.75em 1.2em .8em;width:max-content;max-width:88vw;z-index:4;box-shadow:0 .6em 1.6em -.4em rgb(0 0 0/.5)}.ps-msg:empty{display:none}
@media (max-aspect-ratio:1/1){
.ps[open]{grid-template:auto minmax(0,1fr) auto/minmax(0,1fr)}.ps-top{padding-left:14px;padding-right:14px;padding-top:calc(12px + env(safe-area-inset-top))}
.ps-tray{grid-column:1;grid-row:3;border-radius:24px 24px 0 0;max-height:min(39vh,340px);padding:14px 14px calc(14px + env(safe-area-inset-bottom));gap:10px}.ps-grid{grid-template-columns:repeat(auto-fill,minmax(66px,1fr))}
.ps-tray h3{display:none}
}
@media (prefers-reduced-motion:reduce){.ps *,.ps[open]{animation:none!important;transition:none!important}}`
const ICON = { up: '<path d="M12 19V6M6.500 11 12 5.500l5.500 5.500M5 20h14"/>', bin: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>', turn: '<path d="M19 5v5h-5M5 19v-5h5M18.500 10A7 7 0 0 0 6 8M5.500 14A7 7 0 0 0 18 16"/>', x: '<path d="M5.500 5.500l13 13M18.500 5.500l-13 13"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M4 15V6a2 2 0 0 1 2-2h9"/>', edge: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3.500"/><circle cx="12" cy="12" r="4.500" fill="currentColor"/>', ok: '<path d="m5 12.500 5 5L19.500 7"/>' }
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`

export function createDecorator({ onOpen, onClose, loadFonts } = {}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  const box = document.createElement('dialog'); box.className = 'ps'; box.setAttribute('aria-label', '貼貼紙')
  box.innerHTML = `<div class="ps-top"><p>點貼紙就貼上去</p><button type="button" class="ps-b main" data-do="done">${svg('ok')}完成</button></div>
<div class="ps-stage"><div class="ps-card"><div class="ps-clip"></div><div class="ps-box" hidden><button type="button" class="kill" data-do="kill" aria-label="刪除這張貼紙">${svg('x')}</button><button type="button" class="turn" aria-label="拖曳來放大和旋轉">${svg('turn')}</button></div></div>
<div class="ps-tools" hidden><button type="button" class="ps-b" data-do="copy">${svg('copy')}再一張</button><button type="button" class="ps-b" data-do="edge">${svg('edge')}白邊</button></div></div>
<div class="ps-tray"><button type="button" class="ps-b ps-up" data-do="up">${svg('up')}放自己的圖檔</button><input type="file" accept="image/*" multiple hidden>
<div class="ps-grid" data-mine></div><h3>內建貼紙</h3><div class="ps-grid" data-built></div><small>自己放的圖檔只存在這台裝置的瀏覽器裡，不會上傳。</small></div><p class="ps-msg" role="status"></p>`
  ;(document.querySelector('#ui') ?? document.body).append(box)
  const $ = (s) => box.querySelector(s), stage = $('.ps-stage'), card = $('.ps-card'), clip = $('.ps-clip'), frame = $('.ps-box'), tools = $('.ps-tools'), file = $('input[type=file]')
  const off = new AbortController(), on = (el, k, f, o) => el.addEventListener(k, f, { signal: off.signal, ...o })
  let list = [], now = null, base = null, W = 1, H = 1, ready = false, timer = 0
  const els = new Map() // 貼紙 → 元素
  const say = (t) => { clearTimeout(timer); $('.ps-msg').textContent = t; timer = setTimeout(() => { $('.ps-msg').textContent = '' }, 3600) }
  const copyOf = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0); return c }

  function fit() {
    if (!base) return
    const r = stage.getBoundingClientRect(), tall = innerWidth < innerHeight, k = Math.min((r.width - (tall ? 28 : 70)) / base.width, (r.height - (tall ? 84 : 120)) / base.height)
    W = base.width * k; H = base.height * k; card.style.width = `${W}px`; card.style.height = `${H}px`; card.style.marginBottom = tall ? '46px' : '30px'; list.forEach(place)
  }
  function place(s) {
    const el = els.get(s); if (!el) return
    const img = sprite(s.id, s.edge), w = s.size * Math.min(W, H), h = w * img.height / img.width
    Object.assign(el.style, { left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${w}px`, height: `${h}px` }); el.style.setProperty('--r', `${s.rot}rad`)
    if (s === now) { Object.assign(frame.style, { left: el.style.left, top: el.style.top, width: `${w + 12}px`, height: `${h + 12}px` }); frame.style.setProperty('--r', `${s.rot}rad`) }
  }
  function mount(s, fresh) {
    const el = els.get(s) ?? document.createElement('div'); el.className = `ps-s${fresh ? ' new' : ''}`; el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `貼紙：${LIBRARY.find((b) => b.id === s.id)?.name ?? '自己的圖'}`)
    el.replaceChildren(copyOf(sprite(s.id, s.edge))); els.set(s, el); if (!el.parentNode) clip.append(el); place(s)
  }
  function select(s) { now = s; frame.hidden = tools.hidden = !s; if (s) { $('[data-do=edge]').hidden = !s.id.startsWith('my-'); place(s) } }
  // 新貼紙放在最空的地方，先試照片的四周，再試中間
  const SPOTS = [[0.24, 0.24], [0.76, 0.24], [0.24, 0.6], [0.76, 0.58], [0.5, 0.18], [0.5, 0.66], [0.14, 0.42], [0.86, 0.42], [0.5, 0.42]]
  const spot = () => { const far = ([x, y]) => Math.min(9, ...list.map((s) => Math.hypot((s.x - x) * W, (s.y - y) * H) / Math.min(W, H))); let best = SPOTS[0], d = -1; for (const p of SPOTS) { const f = Math.min(0.5, far(p)); if (f > d + 0.01) { d = f; best = p } } return { x: best[0], y: best[1] } }
  function add(id, from) {
    if (list.length >= MAX) return say(`一張最多貼 ${MAX} 張貼紙`)
    const n = list.length, img = sprite(id, true); if (!img) return
    const s = from ? { ...from, x: clamp(from.x + 0.07, 0, 1), y: clamp(from.y + 0.06, 0, 1) } : { id, edge: true, ...spot(), size: clamp(img.width / img.height, 0.7, 2) * 0.27, rot: (((n * 5) % 7) - 3) * 0.06 }
    list.push(s); mount(s, true); select(s)
  }
  function kill(s = now) { if (!s) return; list.splice(list.indexOf(s), 1); els.get(s)?.remove(); els.delete(s); select(null) }

  // 一根手指拖，兩根手指縮放和旋轉；拉把手也是縮放和旋轉
  const touch = new Map(); let grip = null
  const pair = () => { const [a, b] = [...touch.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 } }
  const start = () => { if (!now) return void (grip = null); if (touch.size > 1) grip = { kind: 'pinch', ...pair(), s: { ...now } }; else { const [p] = touch.values(); grip = p ? { kind: 'drag', x: p[0], y: p[1], s: { ...now } } : null } }
  on(stage, 'pointerdown', (e) => {
    if (e.target.closest('.ps-tools,.kill')) return
    touch.set(e.pointerId, [e.clientX, e.clientY]); try { stage.setPointerCapture(e.pointerId) } catch { /* 測試用的假手指 */ }
    if (e.target.closest('.turn')) { const r = card.getBoundingClientRect(), cx = r.left + now.x * W, cy = r.top + now.y * H; grip = { kind: 'turn', cx, cy, d: Math.hypot(e.clientX - cx, e.clientY - cy), a: Math.atan2(e.clientY - cy, e.clientX - cx), s: { ...now } }; return }
    if (touch.size === 1) {
      const el = e.target.closest('.ps-s'), s = el && [...els].find(([, v]) => v === el)?.[0]; select(s ?? null)
      if (s && list.at(-1) !== s) { list.push(list.splice(list.indexOf(s), 1)[0]); clip.append(el) } // 點到的移到最上面
    }
    start()
  })
  on(stage, 'pointermove', (e) => {
    if (!touch.has(e.pointerId)) return
    touch.set(e.pointerId, [e.clientX, e.clientY]); if (!grip || !now) return
    const g = grip, s0 = g.s
    if (g.kind === 'drag') { now.x = clamp(s0.x + (e.clientX - g.x) / W, 0, 1); now.y = clamp(s0.y + (e.clientY - g.y) / H, 0, 1) }
    else {
      const p = g.kind === 'turn' ? { d: Math.hypot(e.clientX - g.cx, e.clientY - g.cy), a: Math.atan2(e.clientY - g.cy, e.clientX - g.cx) } : pair()
      now.size = clamp(s0.size * p.d / Math.max(8, g.d), 0.06, 1.8); let r = s0.rot + p.a - g.a; r = Math.atan2(Math.sin(r), Math.cos(r)); now.rot = Math.abs(r) < 0.05 ? 0 : r // 接近水平時吸住
      if (g.kind === 'pinch') { now.x = clamp(s0.x + (p.x - g.x) / W, 0, 1); now.y = clamp(s0.y + (p.y - g.y) / H, 0, 1) }
    }
    place(now)
  })
  for (const k of ['pointerup', 'pointercancel']) on(stage, k, (e) => { if (touch.delete(e.pointerId)) start() })
  on(stage, 'wheel', (e) => { if (!now) return; e.preventDefault(); now.size = clamp(now.size * Math.exp(-e.deltaY * 0.0012), 0.06, 1.8); place(now) }, { passive: false })
  on(clip, 'focusin', (e) => { const s = [...els].find(([, v]) => v === e.target)?.[0]; if (s && e.target.matches(':focus-visible')) select(s) })
  on(box, 'keydown', (e) => {
    if (!now || !e.target.closest('.ps-s')) return
    const step = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key]
    if (step) { now.x = clamp(now.x + step[0], 0, 1); now.y = clamp(now.y + step[1], 0, 1) } else if (e.key === '+' || e.key === '=') now.size = clamp(now.size * 1.06, 0.06, 1.8); else if (e.key === '-') now.size = clamp(now.size / 1.06, 0.06, 1.8); else if (e.key === '[') now.rot -= 0.06; else if (e.key === ']') now.rot += 0.06; else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return kill() } else return
    e.preventDefault(); place(now)
  })

  const pickButton = (id, name) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ps-pick'; b.dataset.pick = id; b.setAttribute('aria-label', name); b.append(copyOf(small(id))); return b }
  const small = (id) => { const img = sprite(id, true, 200), k = Math.min(1, 200 / Math.max(img.width, img.height)); if (k === 1) return img; const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return c }
  function drawMine() {
    $('[data-mine]').replaceChildren(...listMine().filter((id) => !isHidden(id)).map((id) => { const d = document.createElement('div'); d.className = 'ps-own'; const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.dataset.drop = id; x.setAttribute('aria-label', '從我的圖檔拿掉'); x.innerHTML = svg('x'); d.append(pickButton(id, '自己的圖'), x); return d }))
  }
  async function take(files) {
    let bad = 0
    for (const f of [...files].filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|heic|avif)$/i.test(f.name)).slice(0, 12)) { try { const id = await addMine(f); if (!box.open) return; drawMine(); add(id) } catch { bad++ } }
    if (bad) say('有圖檔打不開，換一張 PNG 或 JPG 試試')
  }
  const DO = { done: () => box.close(), kill: () => kill(), copy: () => now && add(now.id, now), edge: () => { if (now) { now.edge = !now.edge; mount(now) } }, up: () => file.click() }
  on(box, 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return
    if (b.dataset.do) DO[b.dataset.do](); else if (b.dataset.pick) add(b.dataset.pick); else if (b.dataset.drop) { removeMine(b.dataset.drop); drawMine() }
  })
  on(file, 'change', () => { const f = [...file.files]; file.value = ''; take(f) })
  on(box, 'dragover', (e) => e.preventDefault()); on(box, 'drop', (e) => { e.preventDefault(); e.stopPropagation(); take(e.dataTransfer?.files ?? []) })
  on(document, 'paste', (e) => { if (box.open && e.clipboardData?.files.length) take(e.clipboardData.files) })
  new ResizeObserver(() => { if (box.open) fit() }).observe(stage) // 視窗改大小、貼紙盤長高都要重排
  on(box, 'close', () => { touch.clear(); grip = null; select(null); base = null; card.querySelector(':scope>canvas')?.remove(); onClose?.(list) })

  return {
    // canvas：還沒貼貼紙的明信片；stickers：上次貼的
    async open(canvas, stickers) {
      list = stickers; base = canvas; card.querySelector(':scope>canvas')?.remove(); card.prepend(canvas); els.clear(); clip.replaceChildren(); onOpen?.()
      box.showModal(); fit(); list.forEach((s) => mount(s)); select(null); $('[data-do=done]').focus({ preventScroll: true })
      if (!ready) { ready = true; await loadFonts?.(WORDS); forgetWords(); $('[data-built]').append(...LIBRARY.map((s) => pickButton(s.id, s.name))); await loadMine() }
      drawMine()
    },
    setTheme(id) { const t = THEMES[id] ?? THEMES[DEFAULT_THEME]; box.style.setProperty('--btn', t.button); box.style.setProperty('--btn-ink', t.buttonText); box.style.setProperty('--sw', { sunset: '#e2359a', y2k: '#8f7bff' }[id] ?? t.swatch) },
    dispose() { off.abort(); box.remove(); style.remove() },
  }
}

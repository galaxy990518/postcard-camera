// 我的明信片：右上角的小按鈕，和攤滿明信片的桌面。介面見 docs/分工/第四輪.md
import '@fontsource/archivo-black/latin-400.css'
import '@fontsource/lxgw-wenkai-tc/700.css'
import { THEMES, DEFAULT_THEME } from '../themes.js'
import { createStore } from './store.js'

export const MAX_CARDS = 30
const HOLD = 7000 // 滿了以後，先說要換掉哪一張，過這麼久才真的刪
// 桌布：底色、格紋、深處
const CLOTH = { orchard: ['#ffae1a', '#ff9a00', '#e06c00'], island: ['#17bccb', '#06a5b8', '#007a92'], sunset: ['#f0419c', '#dd2590', '#8a1290'], y2k: ['#ffa3dc', '#ff8bd0', '#a873f5'] }

const CSS = `
#ui .pa-open,.pa{--ink:#1d1640;font-family:'Archivo Black','LXGW WenKai TC','PingFang TC','Microsoft JhengHei','Noto Sans TC',system-ui,sans-serif;font-weight:700;font-synthesis:none;line-height:1.2;color:var(--ink)}
#ui .pa-open{position:absolute;z-index:2;right:calc(var(--edge) + env(safe-area-inset-right));top:calc(2.8vh + min(34vh,18.9vw) + 14px);font-size:15px;transition:opacity .25s,top .4s,transform .28s cubic-bezier(.3,1.7,.5,1),visibility 0s}
#ui .pa-open.high{top:calc(var(--edge) + env(safe-area-inset-top))}
#ui .pa-open.is-away{opacity:0;visibility:hidden;transform:translateY(-40%);transition:opacity .25s,transform .3s,visibility 0s .3s}
#ui .pa-open b{font-weight:inherit;min-width:1.7em;padding:.28em .45em .3em;margin:-.3em -.45em -.3em 0;border-radius:99px;background:var(--btn);color:var(--btn-ink);font-size:.9em;text-align:center}
#ui .pa-open.is-new b{animation:pa-pop .6s cubic-bezier(.3,1.7,.5,1)}@keyframes pa-pop{40%{transform:scale(1.5)}}
.pa-b{font:inherit;border:0;margin:0;cursor:pointer;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;gap:.5em;white-space:nowrap;line-height:1;min-height:44px;padding:0 1.1em;background:#fff;color:var(--ink);box-shadow:0 .5em 1.1em -.45em rgb(0 0 0/.45);touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .28s cubic-bezier(.3,1.7,.5,1),box-shadow .28s;-webkit-text-stroke:.025em currentColor}
.pa-b:hover{transform:translateY(-2px) scale(1.025)}.pa-b:active{transform:translateY(2px) scale(.95);transition-duration:.07s}
.pa-b:focus-visible,.pa-card:focus-visible{outline:4px solid #fff;outline-offset:3px;box-shadow:0 0 0 3px var(--ink),0 0 0 9px var(--ink)}
.pa-b.main{background:var(--btn);color:var(--btn-ink)}.pa-b.bad{background:#d3103a;color:#fff}
.pa-b svg{width:1.2em;height:1.2em;flex:none;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.pa{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;font-size:16px;background:none}
.pa *{box-sizing:border-box}.pa::backdrop{background:none}
.pa-cloth{position:absolute;inset:0;background:radial-gradient(120% 110% at 30% 12%,rgb(255 255 255/.28),transparent 46%),radial-gradient(130% 130% at 50% 40%,transparent 52%,var(--c3)),repeating-linear-gradient(0deg,color-mix(in srgb,var(--c2) 62%,transparent) 0 44px,transparent 44px 88px),repeating-linear-gradient(90deg,color-mix(in srgb,var(--c2) 62%,transparent) 0 44px,transparent 44px 88px),var(--c1)}
.pa[open] .pa-cloth{animation:pa-in .3s}@keyframes pa-in{from{opacity:0}}
.pa-page{position:absolute;inset:0;overflow:auto;overscroll-behavior:contain;padding:calc(84px + env(safe-area-inset-top)) calc(clamp(14px,3vw,56px) + env(safe-area-inset-right)) calc(76px + env(safe-area-inset-bottom)) calc(clamp(14px,3vw,56px) + env(safe-area-inset-left));display:flex;flex-wrap:wrap;justify-content:center;align-content:safe center;gap:clamp(10px,1.6vw,28px) clamp(6px,1vw,18px)}
.pa-card{--a:calc(4/3);--w:clamp(150px,19vw,310px);width:calc(var(--w)*min(1,var(--a)*.78));aspect-ratio:var(--a);align-self:center;padding:0;border:0;margin:0;background:#fffdf6;cursor:pointer;border-radius:3px;position:relative;transform:translate(var(--x),var(--y)) rotate(var(--r));box-shadow:0 1px 1px rgb(0 0 0/.2),0 .5em .9em -.2em rgb(40 10 0/.34),0 1.4em 2em -.9em rgb(40 10 0/.4);transition:transform .35s cubic-bezier(.3,1.5,.5,1),box-shadow .3s;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.pa-page.few .pa-card{--w:min(74vw,400px,calc((100dvh - 190px)*4/3))}.pa-page.few .pa-card{max-width:calc((100dvh - 190px)*var(--a))}
.pa-card img{display:block;width:100%;height:100%;border-radius:inherit}
.pa-card:hover,.pa-card:focus-visible{transform:translate(var(--x),calc(var(--y) - 8px)) rotate(calc(var(--r)*.3)) scale(1.05);z-index:2;box-shadow:0 1px 1px rgb(0 0 0/.2),0 1.6em 2.2em -.6em rgb(40 10 0/.5)}
.pa.is-in .pa-card{animation:pa-drop .5s backwards cubic-bezier(.3,1.3,.5,1);animation-delay:calc(min(var(--i),14)*28ms)}@keyframes pa-drop{from{opacity:0;transform:translate(var(--x),-40px) rotate(calc(var(--r)*3)) scale(1.18)}}
.pa-top{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:center;gap:12px;pointer-events:none;padding:calc(18px + env(safe-area-inset-top)) calc(clamp(14px,2.5vw,44px) + env(safe-area-inset-right)) 0 calc(clamp(14px,2.5vw,44px) + env(safe-area-inset-left))}
.pa-top>*{pointer-events:auto}.pa-top h2{margin:0;font:inherit;font-size:20px;background:#fff;border-radius:99px;padding:.5em .95em .54em;box-shadow:0 .4em 1em -.4em rgb(0 0 0/.4);-webkit-text-stroke:.03em currentColor}
.pa-note{position:absolute;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);margin:0;width:max-content;max-width:calc(100vw - 28px);background:#fff;border-radius:1.4em;padding:.55em 1.1em .6em;font-size:14px;line-height:1.4;text-align:center;box-shadow:0 .4em 1em -.4em rgb(0 0 0/.4);pointer-events:none}
.pa-note em{font-style:normal;color:#b30c33;display:block}.pa-note em:empty{display:none}
.pa-view{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:20px;background:color-mix(in srgb,color-mix(in srgb,var(--c3) 18%,#1b0f3a) 92%,transparent);animation:pa-in .2s}
.pa-view[hidden]{display:none}.pa-list[inert] .pa-note,.pa-list[inert] .pa-top{visibility:hidden}
.pa-view img{--a:calc(4/3);width:min(92vw,calc((100dvh - 170px)*var(--a)),1040px);aspect-ratio:var(--a);border-radius:4px;background:#fffdf6;transform:rotate(-1.2deg);box-shadow:0 2px 3px rgb(0 0 0/.25),0 2.2em 3.4em -1em rgb(0 0 0/.65);animation:pa-big .38s cubic-bezier(.3,1.35,.5,1)}@keyframes pa-big{from{transform:rotate(4deg) scale(.72);opacity:0}}
.pa-acts{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px;min-height:44px}
.pa-acts p{margin:0 .3em 0 0;color:#fff}.pa-acts[hidden]{display:none}
#ui .pa-toast{position:absolute;z-index:4;left:50%;top:calc(var(--edge) + env(safe-area-inset-top));transform:translate(-50%,-220%);visibility:hidden;margin:0;width:max-content;max-width:min(88vw,30em);background:#fff;border-radius:1.4em;padding:.75em 1.2em .8em;font:700 15px/1.45 'LXGW WenKai TC','PingFang TC','Microsoft JhengHei',sans-serif;color:#1d1640;box-shadow:0 .6em 1.6em -.4em rgb(0 0 0/.5);pointer-events:none;transition:transform .45s cubic-bezier(.3,1.4,.5,1),visibility 0s .45s}
#ui .pa-toast.on{transform:translate(-50%,0);visibility:visible;transition-delay:0s}
@media (max-aspect-ratio:1/1){#ui .pa-open{top:calc(var(--edge) + env(safe-area-inset-top))}.pa-card{--w:clamp(130px,42vw,300px)}}
@media (max-width:520px){.pa-acts .pa-b{padding:0 .95em}}
@media (prefers-reduced-motion:reduce){.pa *,.pa .pa-card,#ui .pa-open,#ui .pa-open b,#ui .pa-toast{animation:none!important;transition:none!important}}`

const ICON = { cards: '<rect x="7" y="4" width="14" height="11" rx="2" transform="rotate(8 14 9)"/><path d="M4.500 9 3 18.500a1.500 1.500 0 0 0 1.300 1.700l11 1.300"/>', close: '<path d="M5.500 5.500l13 13M18.500 5.500l-13 13"/>', save: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', bin: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>' }
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`

// 同一張每次都歪同樣的角度
const scatter = (id) => { let h = 7; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 0x5bd1e995) ^ (h >>> 13); const f = (n) => (((h >>> n) & 255) / 255) * 2 - 1; return [f(0) * 6.5, f(8) * 9, f(16) * 11] }
async function shrink(blob) {
  const url = URL.createObjectURL(blob)
  try {
    const i = new Image(); i.src = url; await i.decode()
    const c = document.createElement('canvas'); const k = 640 / Math.max(i.naturalWidth, i.naturalHeight); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height)
    return (await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.86))) ?? blob
  } finally { URL.revokeObjectURL(url) }
}

export function createAlbum({ onOpen, onClose } = {}) {
  const ui = document.querySelector('#ui')
  if (!ui) return { async add() {}, count: () => 0, setTheme() {}, setMode() {}, open() {}, close() {}, dispose() {} }
  const store = createStore(() => load()), items = new Map(), gone = new Set(), off = new AbortController(), on = (el, k, f) => el.addEventListener(k, f, { signal: off.signal })
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  const button = document.createElement('button'); button.type = 'button'; button.className = 'pa-b pa-open is-away'; button.innerHTML = `${svg('cards')}<span>我的明信片</span><b></b>`
  const toast = document.createElement('p'); toast.className = 'pa-toast'; toast.setAttribute('role', 'status')
  const box = document.createElement('dialog'); box.className = 'pa'; box.setAttribute('aria-label', '我的明信片')
  box.innerHTML = `<div class="pa-cloth"></div><div class="pa-list"><div class="pa-page"></div><div class="pa-top"><h2></h2><button type="button" class="pa-b" data-do="close">${svg('close')}關閉</button></div><p class="pa-note"><em></em><span>只存在這台裝置的瀏覽器裡</span></p></div>
<div class="pa-view" hidden><img alt=""><div class="pa-acts" data-acts="main"><button type="button" class="pa-b main" data-do="save">${svg('save')}存成圖片</button><button type="button" class="pa-b" data-do="ask">${svg('bin')}刪除</button><button type="button" class="pa-b" data-do="back">${svg('close')}關閉</button></div>
<div class="pa-acts" data-acts="sure" hidden><p role="alert">刪掉就找不回來了，確定嗎？</p><button type="button" class="pa-b bad" data-do="remove">${svg('bin')}確定刪除</button><button type="button" class="pa-b" data-do="keep">留著</button></div></div>`
  ui.append(button, toast, box)
  const $ = (s) => box.querySelector(s), page = $('.pa-page'), list = $('.pa-list'), view = $('.pa-view'), big = view.querySelector('img'), acts = { main: $('[data-acts=main]'), sure: $('[data-acts=sure]') }
  let mode = 'home', dead = false, now = null, bigUrl = '', bigBlob = null, toastTimer = 0, pruneTimer = 0, queue = Promise.resolve()

  const sorted = () => [...items.values()].sort((a, b) => b.at - a.at)
  const oldest = () => sorted().at(-1)
  const words = (c) => `${c.date} 的明信片${c.message ? `：${c.message}` : ''}`
  const say = (t, ms = 5000) => { clearTimeout(toastTimer); toast.textContent = t; toast.classList.add('on'); toastTimer = setTimeout(() => toast.classList.remove('on'), ms) }

  function refresh() {
    const n = items.size; button.querySelector('b').textContent = n; button.setAttribute('aria-label', `我的明信片，${n} 張`)
    const away = !n || (mode !== 'home' && mode !== 'result'); button.classList.toggle('is-away', away); button.inert = away; button.classList.toggle('high', mode === 'result')
    if (box.open) draw()
  }
  function draw() {
    const cards = sorted(), had = new Map([...page.children].map((el) => [el.dataset.id, el]))
    $('h2').textContent = `我的明信片 ${cards.length} 張`; page.classList.toggle('few', cards.length < 4)
    cards.forEach((c, i) => {
      let el = had.get(c.id); had.delete(c.id)
      if (!el) {
        el = document.createElement('button'); el.type = 'button'; el.className = 'pa-card'; el.dataset.id = c.id; const [r, x, y] = scatter(c.id)
        el.style.cssText = `--r:${r.toFixed(1)}deg;--x:${x.toFixed(0)}px;--y:${y.toFixed(0)}px`; el.append(Object.assign(new Image(), { decoding: 'async', draggable: false }))
      }
      const img = el.firstChild; if (img.src !== c.url) img.src = c.url; img.alt = words(c); el.style.setProperty('--i', i)
      if (page.children[i] !== el) page.insertBefore(el, page.children[i] ?? null)
    })
    had.forEach((el) => el.remove())
    const loose = cards.some((c) => !c.saved)
    $('.pa-note em').textContent = cards.length >= MAX_CARDS ? `已經滿 ${MAX_CARDS} 張，下一張會換掉最舊的（${oldest().date}）` : ''
    $('.pa-note span').textContent = loose ? '這個瀏覽器現在存不了，關掉網頁就會不見，喜歡的記得存成圖片' : '只存在這台裝置的瀏覽器裡'
  }

  const drop = (id) => { const c = items.get(id); if (!c) return; items.delete(id); URL.revokeObjectURL(c.url) }
  // 超過 30 張：先在畫面上說，過幾秒才刪最舊的
  function prune() {
    if (items.size <= MAX_CARDS || pruneTimer) return
    say(`相簿滿 ${MAX_CARDS} 張了，最舊的一張（${oldest().date}）等一下會被換掉`, HOLD)
    pruneTimer = setTimeout(async () => { pruneTimer = 0; while (items.size > MAX_CARDS) { const c = oldest(); if (now === c.id) back(); drop(c.id); await store.remove(c.id) } if (!dead) refresh() }, HOLD)
  }

  function acting(which) { acts.main.hidden = which !== 'main'; acts.sure.hidden = which !== 'sure'; acts[which].querySelector(which === 'sure' ? '[data-do=keep]' : 'button').focus({ preventScroll: true }) }
  async function look(id) {
    const c = items.get(id); if (!c) return
    now = id; bigBlob = null; big.src = c.url; big.alt = words(c); view.hidden = false; list.inert = true; acting('main')
    const blob = await store.full(id); if (now !== id || !blob) return
    bigBlob = blob; const url = URL.createObjectURL(blob), i = new Image(); i.src = url; try { await i.decode() } catch { /* 原圖打不開就留著小圖 */ }
    if (now !== id) return URL.revokeObjectURL(url)
    URL.revokeObjectURL(bigUrl); bigUrl = url; big.src = url
  }
  function back() {
    const id = now; now = null; bigBlob = null; view.hidden = true; list.inert = false; big.removeAttribute('src'); URL.revokeObjectURL(bigUrl); bigUrl = ''
    if (box.open) ([...page.children].find((el) => el.dataset.id === id) ?? page.firstElementChild ?? $('[data-do=close]')).focus({ preventScroll: true })
  }
  async function save() {
    const c = items.get(now); if (!c) return
    const blob = bigBlob ?? (await store.full(c.id)); if (!blob) return
    const name = `postcard-${c.date.replace(/\D/g, '')}.png`, file = new File([blob], name, { type: blob.type || 'image/png' })
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return } catch (e) { if (e.name === 'AbortError') return } }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  }
  async function remove() {
    const id = now; if (!id) return
    const next = sorted().findIndex((c) => c.id === id); gone.add(id); drop(id); back(); refresh()
    ;(page.children[Math.min(next, page.children.length - 1)] ?? $('[data-do=close]')).focus({ preventScroll: true })
    if (!items.size) api.close()
    await (queue = queue.then(() => store.remove(id)))
  }
  const DO = { close: () => api.close(), save, back, remove, ask: () => acting('sure'), keep: () => acting('main') }
  // 每張尺寸不同，圖載好後照它的比例擺
  box.addEventListener('load', (e) => { const i = e.target; if (i.tagName === 'IMG' && i.naturalWidth) (i === big ? big : i.parentElement).style.setProperty('--a', i.naturalWidth / i.naturalHeight) }, { capture: true, signal: off.signal })
  on(button, 'click', () => api.open())
  on(box, 'click', (e) => {
    const b = e.target.closest('[data-do]'), card = e.target.closest('.pa-card')
    if (b) DO[b.dataset.do](); else if (card) look(card.dataset.id); else if (e.target === view) back(); else if (e.target === page) api.close() // 點空白處
  })
  on(box, 'cancel', (e) => { if (e.target !== box) return; e.preventDefault(); if (!acts.sure.hidden && now) acting('main'); else if (now) back(); else api.close() }) // Esc 一次退一層
  on(box, 'close', () => { if (now) back(); onClose?.() })

  const load = async () => { const all = await store.all(); if (dead) return; for (const c of all) if (!items.has(c.id) && !gone.has(c.id)) items.set(c.id, { ...c, saved: true, url: URL.createObjectURL(c.thumb) }); await rescue(); if (dead) return; refresh(); prune() }
  // 之前沒存進瀏覽器的，現在能存就補存
  async function rescue() { for (const c of items.values()) if (!c.saved) { const { saved, url, ...card } = c, blob = await store.full(c.id); if (!blob || !(await store.put(card, blob))) return; if (items.has(c.id)) items.get(c.id).saved = true; else await store.remove(c.id) } }
  const loaded = load()
  const api = {
    // 同一個 id 再呼叫就是覆蓋；使用者刪掉的不會再跑回來
    add({ id = `${Date.now()}`, blob, theme, message = '', date = '' }) {
      id = String(id)
      return (queue = queue.then(async () => {
        await loaded; if (dead || gone.has(id) || !blob) return
        const thumb = await shrink(blob), had = items.get(id), card = { id, at: had?.at ?? Date.now(), theme, message, date, thumb }, saved = await store.put(card, blob)
        if (dead) return; if (gone.has(id)) return store.remove(id)
        const was = items.get(id); items.set(id, { ...card, saved, url: URL.createObjectURL(thumb) }); if (was) URL.revokeObjectURL(was.url)
        if (saved) await rescue()
        refresh(); if (now === id) look(id)
        if (!had) {
          button.classList.remove('is-new'); void button.offsetWidth; button.classList.add('is-new')
          if (!saved) say('這個瀏覽器存不了，關掉網頁就會不見，記得存成圖片', 6500)
          else if (items.size === MAX_CARDS) say(`相簿滿 ${MAX_CARDS} 張了，下一張會換掉最舊的那張`, 6500)
          prune()
        }
      }).catch((e) => console.warn('相簿沒存成功', e)))
    },
    count: () => items.size,
    // 給手機的相簿看：最新的幾張縮圖
    async photos(n = 12) { await loaded; const list = [...items.values()].sort((a, b) => b.at - a.at).slice(0, n); return (await Promise.all(list.map((c) => createImageBitmap(c.thumb).catch(() => null)))).filter(Boolean) },
    setTheme(id) {
      const t = THEMES[id] ?? THEMES[DEFAULT_THEME], c = CLOTH[id] ?? CLOTH[DEFAULT_THEME]
      for (const el of [button, box]) { el.style.setProperty('--btn', t.button); el.style.setProperty('--btn-ink', t.buttonText); c.forEach((v, i) => el.style.setProperty(`--c${i + 1}`, v)) }
    },
    setMode(next) { mode = next; if (mode !== 'home' && mode !== 'result') api.close(); refresh() },
    open() { if (box.open || !items.size) return; draw(); box.classList.add('is-in'); setTimeout(() => box.classList.remove('is-in'), 1100); box.showModal(); page.scrollTop = 0; page.firstElementChild?.focus({ preventScroll: true }); onOpen?.() },
    close() { if (box.open) box.close() },
    dispose() { dead = true; off.abort(); clearTimeout(toastTimer); clearTimeout(pruneTimer); if (box.open) box.close(); for (const id of [...items.keys()]) drop(id); URL.revokeObjectURL(bigUrl); store.close(); button.remove(); toast.remove(); box.remove(); style.remove() },
  }
  api.setTheme(document.documentElement.dataset.theme); refresh()
  return api
}

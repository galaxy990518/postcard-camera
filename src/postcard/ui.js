// 取景（frame）和結果（result）的 HTML 介面。橫式放左邊，直式放下方；每個元件自己帶底色，三套背景上都讀得到
import '@fontsource/archivo-black/latin-400.css'
import '@fontsource/lxgw-wenkai-tc/700.css'
import { THEMES, DEFAULT_THEME } from '../themes.js'
import { MAX_CHARS, tidy, chars } from './card.js'
import { FORMATS, DEFAULT_FORMAT } from './formats.js'

const CSS = `
#ui .pk{--edge:clamp(18px,2.5vw,44px);--row:clamp(47px,3.2vw,54px);--u:clamp(14px,min(.95vw,2.2vh),16px);--ink:#1d1640;position:absolute;inset:0;pointer-events:none;font-family:'Archivo Black','LXGW WenKai TC','PingFang TC','Microsoft JhengHei','Noto Sans TC',system-ui,sans-serif;font-weight:700;font-synthesis:none;font-size:var(--u);line-height:1.2;color:var(--ink)}
#ui .pk *{box-sizing:border-box}
#ui .pk-panel{position:absolute;left:calc(var(--edge) + env(safe-area-inset-left));top:0;bottom:0;width:min(37vw,21em);display:flex;flex-direction:column;justify-content:center;gap:1em;visibility:hidden;opacity:0;transform:translateX(-1.6em);transition:opacity .22s,transform .22s,visibility 0s .22s;outline:none}
#ui .pk-panel.on{visibility:visible;opacity:1;transform:translateY(calc(var(--lift,0px)*-1));transition:opacity .35s .15s,transform .5s .15s cubic-bezier(.3,1.5,.5,1),visibility 0s}
#ui .pk-panel.on>*{pointer-events:auto}
#ui .pk-say{align-self:flex-start;margin:0;position:relative;background:#fff;border-radius:1.4em;padding:.62em 1.1em .68em;box-shadow:0 .4em 1em -.4em rgb(0 0 0/.35);font-size:1.12em;font-weight:700}
#ui .pk-say.big{font-size:1.45em;border-radius:1.1em;padding:.5em .85em .56em;-webkit-text-stroke:.03em currentColor}
#ui .pk-say.big::after{content:'';position:absolute;right:1.5em;bottom:-.42em;width:.95em;height:.95em;background:#fff;transform:rotate(45deg) skew(8deg,8deg);border-radius:.16em}
#ui .pk button{font:inherit;border:0;margin:0;cursor:pointer;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;gap:.5em;white-space:nowrap;line-height:1;touch-action:manipulation;-webkit-tap-highlight-color:transparent;box-shadow:0 .5em 1.1em -.45em rgb(0 0 0/.4);transition:transform .28s cubic-bezier(.3,1.7,.5,1),box-shadow .28s,background-color .5s,color .5s}
#ui .pk button:hover{transform:translateY(-2px) scale(1.025)}
#ui .pk button:active,#ui .pk button.is-down{transform:translateY(2px) scale(.95);box-shadow:0 .15em .4em -.2em rgb(0 0 0/.5);transition-duration:.07s,.07s,.5s,.5s}
#ui .pk button[aria-disabled=true]{cursor:progress;transform:none}
#ui .pk button:focus-visible{outline:4px solid #fff;outline-offset:3px;box-shadow:0 0 0 3px var(--ink),0 0 0 9px var(--ink)}
#ui .pk-main{background:var(--btn);color:var(--btn-ink);font-size:1.25em!important;padding:.78em 1.2em .82em;align-self:stretch;-webkit-text-stroke:.035em currentColor}
#ui .pk-soft{background:#fff;color:var(--ink);padding:.82em 1.15em .86em;min-height:44px;-webkit-text-stroke:.025em currentColor}
#ui .pk-row{display:flex;gap:.7em;pointer-events:none!important}
#ui .pk-row button{pointer-events:auto}#ui .pk-two .pk-main{flex:1}#ui .pk-two .pk-soft{font-size:1.12em}
#ui .pk svg{width:1.15em;height:1.15em;flex:none;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
#ui .pk-zoom{display:flex;align-items:center;gap:.8em;background:#fff;border-radius:999px;padding:.35em 1.1em;box-shadow:0 .5em 1.1em -.45em rgb(0 0 0/.4)}
#ui .pk-zoom svg{width:1.1em;height:1.1em}#ui .pk-zoom svg:last-child{width:1.75em;height:1.75em}
#ui .pk-zoom input{-webkit-appearance:none;appearance:none;flex:1;min-width:0;height:44px;margin:0;background:none;cursor:grab;outline:none;touch-action:none}
#ui .pk-zoom input:active{cursor:grabbing}
#ui .pk-zoom input::-webkit-slider-runnable-track{height:10px;border-radius:9px;background:linear-gradient(90deg,var(--btn) var(--p,0%),#ddd8ea var(--p,0%))}
#ui .pk-zoom input::-moz-range-track{height:10px;border-radius:9px;background:#ddd8ea}
#ui .pk-zoom input::-moz-range-progress{height:10px;border-radius:9px;background:var(--btn)}
#ui .pk-zoom input::-webkit-slider-thumb{-webkit-appearance:none;width:30px;height:30px;margin-top:-10px;border-radius:50%;background:var(--btn);border:4px solid #fff;box-shadow:0 2px 8px rgb(0 0 0/.4);transition:transform .25s cubic-bezier(.3,1.7,.5,1)}
#ui .pk-zoom input::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:var(--btn);border:4px solid #fff;box-shadow:0 2px 8px rgb(0 0 0/.4)}
#ui .pk-zoom input:active::-webkit-slider-thumb{transform:scale(1.18)}
#ui .pk-zoom:has(input:focus-visible),#ui .pk-field:focus-within{box-shadow:0 0 0 3px #fff,0 0 0 7px var(--ink)}
#ui .pk-field{display:flex;align-items:center;gap:.5em;background:#fff;border-radius:1.5em;padding:0 1.15em;box-shadow:0 .5em 1.1em -.45em rgb(0 0 0/.4);transition:box-shadow .2s}
#ui .pk-field input{font:inherit;font-size:max(16px,1.12em);color:var(--ink);flex:1;min-width:0;height:3.1em;border:0;background:none;outline:none;padding:0}
#ui .pk-field input::placeholder{color:#716a8c;opacity:1}
#ui .pk-field output{font-size:.8em;color:#5d5678;font-variant-numeric:tabular-nums}
#ui .pk-size{display:flex;margin:0;padding:.3em;border:0;min-width:0;background:#fff;border-radius:1.3em;box-shadow:0 .5em 1.1em -.45em rgb(0 0 0/.4)}
#ui .pk-size label{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:.3em;padding:.5em .1em .42em;border-radius:1em;cursor:pointer;font-size:.92em;line-height:1.2;white-space:nowrap;-webkit-tap-highlight-color:transparent;transition:background .2s,color .2s}
#ui .pk-size input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
#ui .pk-size i{display:block;border:2.4px solid currentColor;border-radius:3px;margin:auto}
#ui .pk-size label:has(:checked){background:var(--btn);color:var(--btn-ink)}
#ui .pk-size label:has(:focus-visible){box-shadow:0 0 0 3px #fff,0 0 0 6px var(--ink)}
#ui .pk-toast{position:absolute;left:50%;top:calc(var(--edge) + env(safe-area-inset-top));transform:translate(-50%,-180%);width:max-content;max-width:min(86vw,30em);background:#fff;color:var(--ink);border-radius:1.5em;padding:.8em 1.3em;display:flex;align-items:center;gap:.6em;box-shadow:0 .6em 1.6em -.4em rgb(0 0 0/.5);visibility:hidden;transition:transform .45s cubic-bezier(.3,1.4,.5,1),visibility 0s .45s;z-index:3}
#ui .pk-toast.on{transform:translate(-50%,0);visibility:visible;transition-delay:0s}
#ui .pk-toast.bad svg{color:#e0143c}
#ui .pk-spin{animation:pk-spin .8s linear infinite}@keyframes pk-spin{to{transform:rotate(1turn)}}
#ui .pk-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (max-aspect-ratio:1/1){
#ui .pk{--u:clamp(14px,min(4.1vw,2.1vh),16px)}
#ui .pk-panel{left:calc(var(--edge) + env(safe-area-inset-left));right:calc(var(--edge) + env(safe-area-inset-right));top:auto;bottom:calc(var(--edge) + var(--row) + env(safe-area-inset-bottom) + .9em);width:auto;max-width:34em;margin:0 auto;gap:.8em;transform:translateY(1.6em)}
#ui .pk-say{align-self:center}#ui .pk-say.big::after{right:50%;top:-.36em;bottom:auto}
#ui .pk-row{justify-content:center}
}
@media (prefers-reduced-motion:reduce){#ui .pk-panel,#ui .pk-panel.on,#ui .pk button,#ui .pk-toast{transition:none}#ui .pk-spin{animation-duration:2.4s}}`

const ICON = {
  peel: '<path d="M20 12V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h5l8-8Z"/><path d="M12 20v-5a3 3 0 0 1 3-3h5"/>',
  back: '<path d="M10 5 4 12l6 7M4.500 12H20"/>', swap: '<path d="M4 9h13l-4-4M20 15H7l4 4"/>', save: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', again: '<path d="M19.500 12A7.500 7.500 0 1 1 17 6.400L20 9M20 4v5h-5"/>',
  shoot: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.200" fill="currentColor"/>', pic: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 17 5-5 4 4 3-3 4 4"/>', warn: '<circle cx="12" cy="12" r="9"/><path d="M12 7.500v5.500M12 16.500v.1"/>', wait: '<path d="M12 3a9 9 0 1 1-9 9"/>',
}
const svg = (k, cls = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${cls}">${ICON[k]}</svg>`

const HTML = `
<section class="pk-panel" data-mode="frame" aria-label="取景" tabindex="-1">
<p class="pk-say">拖曳照片，調整構圖</p>
<fieldset class="pk-size"><legend class="pk-sr">明信片尺寸</legend>${Object.values(FORMATS).map((f) => { const k = 25 / Math.max(f.w, f.h); return `<label><input type="radio" name="pk-size" value="${f.id}"><i style="width:${Math.round(f.w * k)}px;height:${Math.round(f.h * k)}px"></i>${f.name}</label>` }).join('')}</fieldset>
<label class="pk-zoom">${svg('pic')}<span class="pk-sr">縮放</span><input type="range" min="1" max="4" step="0.01" value="1">${svg('pic')}</label>
<button type="button" class="pk-main" data-do="onShoot">${svg('shoot')}<span>拍照</span></button>
<div class="pk-row"><button type="button" class="pk-soft" data-do="onHome">${svg('back')}返回</button><button type="button" class="pk-soft" data-do="onRepick">${svg('swap')}換一張</button></div>
</section>
<section class="pk-panel" data-mode="result" aria-label="明信片完成" tabindex="-1">
<h2 class="pk-say big">寄給誰好呢？</h2>
<label class="pk-field"><span class="pk-sr">寫一句話，最多 ${MAX_CHARS} 個字</span><input type="text" placeholder="寫一句話" autocomplete="off" enterkeyhint="done"><output aria-hidden="true"></output></label>
<div class="pk-row pk-two"><button type="button" class="pk-soft" data-do="onDecorate">${svg('peel')}貼紙</button><button type="button" class="pk-main" data-do="onSave">${svg('save')}<span>存成圖片</span></button></div>
<div class="pk-row"><button type="button" class="pk-soft" data-do="onHome">${svg('back')}返回</button><button type="button" class="pk-soft" data-do="onAgain">${svg('again')}再拍一張</button></div>
</section>
<div class="pk-toast"><span class="pk-ico" style="display:contents"></span><span class="pk-msg" role="status"></span></div>`

export function createPostcardUI(h = {}) {
  const host = document.querySelector('#ui') ?? document.body
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  const root = document.createElement('div'); root.className = 'pk'; root.innerHTML = HTML; host.append(root)
  const $ = (s) => root.querySelector(s), panels = [...root.querySelectorAll('.pk-panel')], zoom = $('.pk-zoom input'), text = $('.pk-field input'), count = $('.pk-field output'), toast = $('.pk-toast'), msg = $('.pk-msg')
  const off = new AbortController(), on = (el, type, f) => el.addEventListener(type, f, { signal: off.signal })
  let mode = 'home', timer = 0, busy = false

  for (const b of root.querySelectorAll('button')) on(b, 'click', () => { b.classList.add('is-down'); setTimeout(() => b.classList.remove('is-down'), 130); if (!busy) h[b.dataset.do]?.() }) // 同步呼叫：換一張要開選檔視窗

  const fill = () => zoom.style.setProperty('--p', `${((zoom.value - 1) / 3) * 100}%`)
  const speak = () => zoom.setAttribute('aria-valuetext', `${Number(zoom.value).toFixed(1)} 倍`)
  on(zoom, 'input', () => { fill(); speak(); h.onZoom?.(Number(zoom.value)) }); fill(); speak()

  for (const r of root.querySelectorAll('.pk-size input')) on(r, 'change', () => h.onFormat?.(r.value))

  // 注音、拼音還在選字時不送出，也不截斷
  let composing = false, sent = ''
  const send = () => {
    if (composing) return
    const list = chars(text.value); if (list.length > MAX_CHARS) text.value = list.slice(0, MAX_CHARS).join('')
    const n = chars(text.value).length; count.textContent = n ? `${n}/${MAX_CHARS}` : ''
    const t = tidy(text.value); if (t !== sent) { sent = t; h.onMessage?.(t) }
  }
  on(text, 'compositionstart', () => { composing = true }); on(text, 'compositionend', () => { composing = false; send() }); on(text, 'input', send)
  on(text, 'keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) text.blur() })

  // 手機鍵盤蓋住輸入框時，把整組操作往上推到剛好看得見
  const vv = window.visualViewport, result = panels[1]
  const lift = () => {
    let up = 0
    if (vv && mode === 'result' && document.activeElement === text) {
      const field = text.closest('.pk-field'), bottom = result.offsetTop + field.offsetTop + field.offsetHeight, seen = vv.offsetTop + vv.height - 12
      if (vv.height * vv.scale < innerHeight - 80) up = Math.max(0, Math.min(bottom - seen, result.offsetTop + field.offsetTop - 8))
    }
    result.style.setProperty('--lift', `${Math.round(up)}px`)
  }
  if (vv) { on(vv, 'resize', lift); on(vv, 'scroll', lift) }
  on(text, 'focus', lift); on(text, 'blur', () => { lift(); if (window.scrollY) window.scrollTo(0, 0) })

  function show(icon, words, bad, ms) {
    clearTimeout(timer); $('.pk-ico').innerHTML = svg(icon, icon === 'wait' ? 'pk-spin' : ''); toast.classList.toggle('bad', bad); msg.setAttribute('role', bad ? 'alert' : 'status'); msg.textContent = words; toast.classList.add('on')
    if (ms) timer = setTimeout(hide, ms)
  }
  const hide = () => { clearTimeout(timer); timer = 0; toast.classList.remove('on') }
  const mainOf = (m) => panels.find((p) => p.dataset.mode === m)?.querySelector('.pk-main')

  const api = {
    setMode(next) {
      const changed = next !== mode; mode = next
      if (busy) api.busy(false) // 換到新畫面就代表上一件事做完了，按鈕不能卡在忙碌
      for (const p of panels) { const yes = p.dataset.mode === mode; p.classList.toggle('on', yes); p.inert = !yes }
      if (!changed) return
      if (mode === 'frame' || mode === 'home') { text.value = ''; composing = false; send() } // 會通知 onMessage('')，舊的字才不會印到下一張
      lift(); panels.find((p) => p.dataset.mode === mode)?.focus({ preventScroll: true }) // 鍵盤操作從這裡接著走；不直接進輸入框，手機才不會馬上跳鍵盤
    },
    setZoom(v) { zoom.value = v; fill(); speak() },
    setFormat(id) { const r = root.querySelector(`.pk-size input[value="${id}"]`); if (r) r.checked = true },
    // 直式時明信片只能用面板上方的空間
    top: () => panels[1].offsetTop,
    setTheme(id) { const t = THEMES[id] ?? THEMES[DEFAULT_THEME]; root.style.setProperty('--btn', t.button); root.style.setProperty('--btn-ink', t.buttonText) },
    error(words) { show('warn', words, true, 4500) },
    busy(yes) {
      busy = !!yes
      for (const m of ['frame', 'result']) { const b = mainOf(m), i = b.querySelector('svg'); b.setAttribute('aria-disabled', busy); b.setAttribute('aria-busy', busy); /* 不用 disabled，鍵盤焦點才不會掉 */ i.outerHTML = busy && m === mode ? svg('wait', 'pk-spin') : svg(m === 'frame' ? 'shoot' : 'save') }
      if (busy && mode === 'home') show('wait', '照片準備中…', false); else if (!busy && !toast.classList.contains('bad')) hide()
    },
    dispose() { off.abort(); clearTimeout(timer); root.remove(); style.remove() },
  }
  api.setTheme(document.documentElement.dataset.theme); api.setMode('home'); api.setFormat(DEFAULT_FORMAT)
  return api
}

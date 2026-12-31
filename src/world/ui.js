// 左下按鈕、右下三個色票（HTML）。色票用原生 radio，方向鍵可以切換
import '@fontsource/archivo-black/latin-400.css'
import { THEMES, THEME_IDS } from '../themes.js'

const CSS = `
#ui{position:fixed;inset:0;pointer-events:none;font-family:'Archivo Black',system-ui,sans-serif;--edge:clamp(18px,2.5vw,44px)}
#ui>*{pointer-events:auto}
#ui .pc-make{position:absolute;left:calc(var(--edge) + env(safe-area-inset-left));bottom:calc(var(--edge) + env(safe-area-inset-bottom));margin:0;border:0;border-radius:999px;cursor:pointer;
  font:inherit;font-size:clamp(15px,1.15vw,17px);line-height:1;letter-spacing:-.01em;white-space:nowrap;padding:1.05em 1.35em 1.1em;color:var(--pc-ink);background:var(--pc-btn);
  transition:background-color .6s,color .6s,transform .28s cubic-bezier(.3,1.7,.5,1),box-shadow .28s,opacity .25s;box-shadow:0 .5em 1.1em -.45em rgb(0 0 0/.38);-webkit-tap-highlight-color:transparent;touch-action:manipulation}
#ui .pc-make:hover{transform:translateY(-3px) scale(1.025)}
#ui .pc-make:active,#ui .pc-make.is-down{transform:translateY(2px) scale(.95);box-shadow:0 .15em .4em -.2em rgb(0 0 0/.5);transition-duration:.6s,.6s,.07s,.07s}
#ui .pc-make:focus-visible{outline:4px solid #fff;outline-offset:4px}
#ui .pc-make.is-away{opacity:0;visibility:hidden;transform:translateY(40%) scale(.9);transition:opacity .25s,transform .3s,visibility 0s .3s}
#ui .pc-make.jelly{color:#fff;border-radius:16px;background:repeating-linear-gradient(90deg,rgb(255 255 255/.09) 0 1px,transparent 1px 5px),linear-gradient(180deg,#ff63b5,#ff1f93 45%,#d8006f);text-shadow:0 1px 2px rgb(110 0 60/.7);box-shadow:inset 0 0 0 1.5px #6d1446,inset 0 .7em .7em -.55em rgb(255 255 255/.85),0 0 0 4px #e9e8f2,0 0 0 5px #8f8cab,0 .7em 1.2em -.2em rgb(60 20 90/.55)}
#ui .pc-themes{position:absolute;z-index:2;right:calc(var(--edge) + env(safe-area-inset-right));bottom:calc(var(--edge) + env(safe-area-inset-bottom));margin:0;padding:0;border:0;min-width:0;display:flex;gap:clamp(7px,1.1vw,16px);align-items:center;height:clamp(47px,3.2vw,54px)}
#ui .pc-themes label{position:relative;display:block;width:clamp(30px,max(2.5vw,min(36px,9vw)),42px);aspect-ratio:1;border-radius:50%;cursor:pointer;-webkit-tap-highlight-color:transparent}
#ui .pc-themes input{position:absolute;inset:0;margin:0;opacity:0;cursor:pointer;width:100%;height:100%}
#ui .pc-themes i{position:absolute;inset:0;border-radius:50%;background:var(--c);box-shadow:0 0 0 0 #fff,0 3px 10px rgb(0 0 0/.22);transition:box-shadow .3s,transform .3s cubic-bezier(.3,1.7,.5,1)}
#ui .pc-themes label:hover i{transform:scale(1.08)}
#ui .pc-themes input:checked+i{box-shadow:0 0 0 clamp(4px,.36vw,6px) #fff,0 4px 14px rgb(0 0 0/.3);transform:scale(.94)}
#ui .pc-themes input:focus-visible+i{outline:3px solid #111;outline-offset:clamp(6px,.5vw,9px)}
#ui .pc-themes input[value=y2k]:checked+i{background:radial-gradient(circle at 36% 30%,#ffd3ea 0 9%,transparent 22%),radial-gradient(circle,#ff2f9c 0 38%,#a80060 43%,transparent 45%),linear-gradient(150deg,#fff,#c9c8dc 48%,#8d8aa8 72%,#f2f1f8)}
#ui .pc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (max-width:380px){#ui .pc-make{padding-left:.8em;padding-right:.8em}#ui .pc-themes{gap:5px}#ui .pc-themes label{width:27px}}
@media (prefers-reduced-motion:reduce){#ui .pc-make,#ui .pc-themes i{transition:none}}`

export function createUI(onTheme, onMake) {
  const root = document.querySelector('#ui')
  if (!root) return { set() {}, setMode() {}, origin: () => [0.9, 0.1], dispose() {} }
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  const make = document.createElement('button'); make.type = 'button'; make.className = 'pc-make'; make.textContent = 'Make a postcard'
  // Enter 沒有 :active 狀態，補一個按壓
  const press = () => { make.classList.add('is-down'); setTimeout(() => make.classList.remove('is-down'), 130) }
  make.addEventListener('click', () => { press(); onMake?.() }) // 同步呼叫，才能開選檔視窗
  const set = document.createElement('fieldset'); set.className = 'pc-themes'
  const legend = document.createElement('legend'); legend.className = 'pc-sr'; legend.textContent = '相機配色'; set.append(legend)
  const inputs = {}
  for (const id of THEME_IDS) {
    const label = document.createElement('label'), input = document.createElement('input'), dot = document.createElement('i')
    label.title = THEMES[id].name; label.style.setProperty('--c', id === 'y2k' ? 'radial-gradient(circle at 32% 28%,#fff 0 9%,transparent 24%),linear-gradient(140deg,#ff6fc8,#b487ff 48%,#5fdcff)' : THEMES[id].swatch)
    Object.assign(input, { type: 'radio', name: 'pc-theme', value: id }); input.setAttribute('aria-label', THEMES[id].name)
    input.addEventListener('change', () => input.checked && onTheme?.(id))
    label.append(input, dot); set.append(label); inputs[id] = input
  }
  root.append(make, set)
  return {
    set(id) { make.classList.toggle('jelly', id === 'y2k'); root.style.setProperty('--pc-btn', THEMES[id].button); root.style.setProperty('--pc-ink', THEMES[id].buttonText); inputs[id].checked = true },
    // 不在首頁時收起按鈕，色票一直都在
    setMode(mode) { const away = mode !== 'home'; make.classList.toggle('is-away', away); make.inert = away },
    // 色票中心在畫面上的位置（0～1，左下為原點），換主題時背景從這裡擴散
    origin(id) { const b = inputs[id].getBoundingClientRect(); return [(b.left + b.width / 2) / innerWidth, 1 - (b.top + b.height / 2) / innerHeight] },
    dispose() { make.remove(); set.remove(); style.remove() },
  }
}

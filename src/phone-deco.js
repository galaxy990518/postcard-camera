// 手機的「裝飾」模式，由「總管」分頁維護：面板、點貼、拖移、旋轉、刪除、一鍵排法。每支手機各存各的，只存在這個瀏覽器
import { createDeco, kinds } from './phone/deco.js'
import { preset, layouts } from './phone/deco/presets.js'
import { createDressing, CSS as LOOK_CSS } from './phone-look.js'

const KEEP = 'postcard-phone-deco', TIP = '點手機貼上，拖曳可以移動'
const read = () => { try { const o = JSON.parse(localStorage.getItem(KEEP)); return o && typeof o === 'object' ? o : {} } catch { return {} } }

export const CSS = `
.pd{position:fixed;left:50%;bottom:calc(clamp(10px,2vw,24px) + env(safe-area-inset-bottom));transform:translateX(-50%);box-sizing:border-box;width:min(760px,calc(100vw - 20px));z-index:4;background:rgb(255 255 255/.95);border-radius:26px;padding:12px;display:grid;gap:8px;color:#1d1640;font:600 14px/1.2 'LXGW WenKai TC','PingFang TC','Microsoft JhengHei',sans-serif;box-shadow:0 8px 30px rgb(20 20 60/.25)}
.pd[hidden],.pd-pane[hidden]{display:none}.pd-pane{display:grid;gap:9px;min-width:0}.pd-tabs{display:flex;gap:2px;background:#efeaf6;border-radius:99px}.pd .pd-tabs button{background:none}.pd .pd-tabs button[aria-selected=true]{background:#1d1640;color:#fff}.pd .pd-share{background:none;box-shadow:inset 0 0 0 2px #d3146f;color:#b30d5b}.pd-row{display:flex;gap:6px;align-items:center;min-width:0}.pd-kinds{overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}.pd-kinds::-webkit-scrollbar{display:none}
.pd button{font:inherit;color:inherit;border:0;border-radius:99px;background:#efeaf6;min-height:40px;padding:0 .95em;cursor:pointer;white-space:nowrap;flex:none}
.pd button[aria-pressed=true]{background:#1d1640;color:#fff}.pd button:disabled{opacity:.4;cursor:default}.pd button:focus-visible{outline:3px solid #f0298c;outline-offset:2px}
.pd .pd-color{width:36px;min-height:36px;padding:0;background:var(--c);box-shadow:inset 0 0 0 1px rgb(30 20 60/.18)}.pd .pd-color[aria-pressed=true]{background:var(--c);box-shadow:0 0 0 3px #fff,0 0 0 5px #1d1640}
.pd p{margin:0 0 0 4px;min-width:0;font-size:13px;color:#574d78}.pd .pd-done{background:#f0298c;color:#fff;background:#d3146f}
.pd-colors{gap:11px;padding-left:5px}.pd-space{flex:1}
@media(max-width:480px){.pd{font-size:13px;padding:10px}.pd button{padding:0 .8em}.pd-row.pd-acts{flex-wrap:wrap}}`

const TABS = [['look', '配色', '幫手機換顏色'], ['gems', '水鑽', TIP], ['charm', '鑰匙圈', '點一個掛上去，可以拉拉看']]

export function createDecorating({ renderer, phone, onDone, onTab, onPart, onShare }) {
  const deco = createDeco({ renderer }), kept = read()
  let id = null, kind = 'star', color = 1, angle = 0, selected = null, style = -1, drag = null, timer = 0
  const css = document.createElement('style'); css.textContent = CSS + LOOK_CSS; document.head.append(css)
  const el = document.createElement('div'); el.className = 'pd'; el.hidden = true; el.setAttribute('role', 'group'); el.setAttribute('aria-label', '裝飾手機')
  el.innerHTML = `<div class="pd-row"><div class="pd-tabs" role="tablist">${TABS.map(([k, t]) => `<button type="button" role="tab" data-tab="${k}">${t}</button>`).join('')}</div><span class="pd-space"></span><button type="button" class="pd-share">分享</button><button type="button" class="pd-done">完成</button></div><p role="status">${TIP}</p><div class="pd-pane" data-pane="gems"><div class="pd-row pd-kinds">${Object.entries(kinds).map(([k, v]) => `<button type="button" data-kind="${k}">${v[0]}</button>`).join('')}</div><div class="pd-row pd-colors"></div><div class="pd-row pd-acts"><button type="button" data-do="turn">轉一下</button><button type="button" data-do="remove">拿掉這顆</button><span class="pd-space"></span><button type="button" data-do="undo" hidden>復原</button><button type="button" data-do="preset">幫我排</button><button type="button" data-do="clear">全部拿掉</button></div></div>`
  document.body.append(el)
  const tip = el.querySelector('p'), colors = el.querySelector('.pd-colors'), act = (k) => el.querySelector(`[data-do=${k}]`), kindsEl = [...el.querySelectorAll('[data-kind]')]
  const hint = () => TABS.find(([k]) => k === tab)[2], say = (t) => { tip.textContent = t; clearTimeout(timer); if (t !== hint()) timer = setTimeout(() => { tip.textContent = hint() }, 2600) }
  let tab = 'look'
  const dress = createDressing({ phone, say, onPart }); dress.look.dataset.pane = 'look'; dress.charm.dataset.pane = 'charm'; el.append(dress.look, dress.charm)
  const panes = [...el.querySelectorAll('[data-pane]')], tabs = [...el.querySelectorAll('[data-tab]')]
  function show(next) { tab = next; panes.forEach((p) => { p.hidden = p.dataset.pane !== tab }); tabs.forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab)); if (tab === 'gems') select(null); else dress.draw(); say(hint()); onTab?.(tab) }
  tabs.forEach((b) => { b.onclick = () => show(b.dataset.tab) })
  const find = (key) => deco.save().find((p) => p.id === key)
  function store() { if (!id) return; kept[id] = deco.save(); try { localStorage.setItem(KEEP, JSON.stringify(kept)) } catch { /* 無痕模式存不了就算了 */ } }
  function draw() {
    kindsEl.forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === kind))
    colors.replaceChildren(...kinds[kind][3].map((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pd-color'; b.style.setProperty('--c', c); b.setAttribute('aria-label', `顏色 ${i + 1}`); b.setAttribute('aria-pressed', i === color); b.onclick = () => { color = i; if (selected) { deco.recolor(selected, i); store() } draw() }; return b }))
    act('remove').disabled = !selected; act('clear').disabled = !deco.save().length
  }
  function select(key) { selected = key; const p = key && find(key); if (p) { kind = p.kind; color = p.color; angle = p.rotation } draw() }
  kindsEl.forEach((b) => { b.onclick = () => { kind = b.dataset.kind; color = Math.min(color, kinds[kind][3].length - 1); angle = 0; select(null) } })
  act('turn').onclick = () => { const next = angle + Math.PI / 6; if (selected && !deco.rotate(selected, next)) return say('轉過去會超出邊界，先移開一點'); angle = next; if (selected) store(); else say('下一顆會轉個角度') }
  act('remove').onclick = () => { if (selected && deco.remove(selected)) { store(); select(null) } }
  // 一次換掉整面之前先留一份，按「復原」拿得回來
  let before = null
  const swap = (f) => { before = deco.save(); f(); store(); select(null); act('undo').hidden = !before.length }
  act('undo').onclick = () => { if (before) deco.load(before); before = null; act('undo').hidden = true; store(); select(null) }
  act('preset').onclick = () => { style = (style + 1) % layouts.length; swap(() => deco.load(preset(id, style))); say(`${layouts[style]}，再按一次換一種`) }
  act('clear').onclick = () => swap(() => deco.clear())
  const settle = () => { if (drag?.hit && drag.moved) store(); drag = null } // 拖到一半被打斷：停在最後的位置
  const api = {
    deco, el, get open() { return !el.hidden }, get placing() { return !el.hidden && tab === 'gems' },
    // 引擎換上哪一支就貼到哪一支；null 是舊模型要丟掉了
    attach(model, next) { settle(); if (!model) return deco.detach(); id = next; dress.wear(next); deco.attach(model, next); if (kept[id]) deco.load(kept[id]); selected = null; before = null; act('undo').hidden = true; style = { a: 0, b: 1, c: 2 }[next] - 1; if (!el.hidden) { draw(); dress.draw() } },
    show() { el.hidden = false; show(tab) },
    hide() { if (el.hidden) return; settle(); el.hidden = true; selected = null; onDone?.() },
    down(ray, x, y) { if (tab !== 'gems') return false; const hit = deco.hitTest(ray), at = deco.project(ray), p = hit && find(hit); drag = { hit, x, y, moved: false, dx: p && at ? p.x - at.x : 0, dy: p && at ? p.y - at.y : 0 }; if (hit) { select(hit); say('選到了，可以換顏色、轉一下或拿掉') } return !!hit },
    move(ray, x, y) { if (!drag) return false; if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 0.015) return !!drag.hit; drag.moved = true; if (!drag.hit) return false; const p = deco.project(ray); if (!p || !deco.move(drag.hit, p.x + drag.dx, p.y + drag.dy)) say('這裡不能貼'); return true },
    up(ray, ok = true) {
      const d = drag; drag = null; if (!d) return
      if (d.hit) return void (d.moved && store())
      if (d.moved || !ok) return
      const p = deco.project(ray); if (!p) return select(null)
      const key = deco.add(kind, p.x, p.y, angle, color)
      if (key) { store(); draw() } else say(deco.save().length >= 80 ? '貼滿 80 顆了' : '這裡不能貼，離螢幕和邊邊遠一點')
    },
    update: (t) => deco.update(t), setQuality: (q) => deco.setQuality(q),
  }
  el.querySelector('.pd-done').onclick = () => api.hide()
  el.querySelector('.pd-share').onclick = () => { api.hide(); onShare?.() }
  addEventListener('keydown', (e) => { if (el.hidden) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); api.hide() } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) act('remove').click() }, true)
  return api
}

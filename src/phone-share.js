// 把手機存成一張卡或一段開合動畫，由「總管」分頁維護。全部在瀏覽器裡做，不會上傳
import * as THREE from 'three'
import { backgrounds, makeImage, makeGif, makeVideo, canVideo } from './phone/share/index.js'

export const CSS = `
.px{box-sizing:border-box;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;border:0;padding:calc(14px + env(safe-area-inset-top)) 16px calc(14px + env(safe-area-inset-bottom));background:#e9e2f6;color:#1d1640;font:600 15px/1.2 'LXGW WenKai TC','PingFang TC','Microsoft JhengHei',sans-serif;overflow:auto}
.px[open]{display:grid;grid-template:auto minmax(200px,1fr) auto/minmax(0,1fr);overflow-x:hidden;gap:12px;justify-items:center}.px>*{width:min(560px,100%)}
.px header{display:flex;align-items:center;justify-content:space-between}.px h2{margin:0;font-size:20px}
.px button,.px input{font:inherit;color:inherit}.px button{border:0;border-radius:99px;background:#fff;min-height:44px;padding:0 1.1em;cursor:pointer;white-space:nowrap;flex:none}.px button[aria-pressed=true]{background:#1d1640;color:#fff}.px button:disabled{opacity:.45;cursor:default}.px :focus-visible{outline:3px solid #d3146f;outline-offset:2px}
.px-view{position:relative;min-height:0;display:grid;place-items:center}.px-view img,.px-view canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 10px 24px rgb(30 20 70/.28));transition:opacity .2s}.px-view[aria-busy=true] img{opacity:.35}
.px-view canvas{opacity:1!important}.px-view p{position:relative;margin:0;background:#1d1640;color:#fff;border-radius:99px;padding:.8em 1.3em}.px-view p:empty{display:none}
.px-form{display:grid;grid-template-columns:minmax(0,1fr);gap:9px}.px .px-save{flex:1}.px .px-save:has(+.px-go:not([hidden])){flex:none}.px [hidden]{display:none}.px-row{display:flex;gap:8px;align-items:center}.px-bgs{overflow-x:auto;scrollbar-width:none;padding:6px 5px;margin:-6px 0;gap:11px}.px .px-bg{width:38px;min-height:38px;padding:0;background:linear-gradient(135deg,var(--a),var(--b));box-shadow:0 2px 6px rgb(30 20 70/.25)}.px .px-bg[aria-pressed=true]{background:linear-gradient(135deg,var(--a),var(--b));box-shadow:0 0 0 3px #e9e2f6,0 0 0 6px #1d1640}.px .px-bg[data-id=transparent]{background:repeating-conic-gradient(#bbb 0 25%,#fff 0 50%) 0 0/14px 14px}
.px input{box-sizing:border-box;flex:1;min-width:0;min-height:44px;border:2px solid #b9acd6;border-radius:99px;background:#fff;padding:0 1.1em;font-size:16px}.px .px-go{flex:1;background:#d3146f;color:#fff}
@media(max-width:480px){.px{font-size:14px}.px button{padding:0 .95em}}
@media(orientation:landscape) and (max-height:600px){.px[open]{grid-template:auto minmax(0,1fr)/1fr 1fr}.px header{grid-column:1/-1;width:100%}.px-view{height:100%}}`

export function createSharing({ renderer, scene, rig, phone, before, after }) {
  const el = document.createElement('dialog'); el.className = 'px'; el.setAttribute('aria-label', '存成圖片或動畫')
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  const seg = (key, list) => list.map(([v, t]) => `<button type="button" data-${key}="${v}">${t}</button>`).join('')
  el.innerHTML = `<header><h2>傳給朋友</h2><button type="button" class="px-close">回去</button></header><div class="px-view" aria-live="polite"><img alt="做好的卡片"><canvas role="img" aria-label="開合動畫預覽" hidden></canvas><p></p></div>
<div class="px-form"><div class="px-row">${seg('kind', [['open', '打開'], ['shut', '闔上'], ['gif', '開合動畫']])}</div><div class="px-row">${seg('size', [['story', '限動'], ['square', '方形']])}<input type="text" maxlength="16" placeholder="寫一句話" aria-label="寫一句話，最多 16 個字" autocomplete="off" enterkeyhint="done"></div><div class="px-row px-bgs">${backgrounds.map((b) => `<button type="button" class="px-bg" data-bg="${b.id}" data-id="${b.id}" aria-label="${b.name}" title="${b.name}" style="--a:${b.color};--b:${b.accent}"></button>`).join('')}</div><div class="px-row"><button type="button" class="px-save">存下來</button><button type="button" class="px-go">傳給朋友</button></div></div>`
  document.body.append(el)
  const img = el.querySelector('img'), note = el.querySelector('.px-view p'), view = el.querySelector('.px-view'), go = el.querySelector('.px-go'), save = el.querySelector('.px-save'), text = el.querySelector('input')
  const want = { kind: 'open', size: 'story', bg: 'c' }, eye = new THREE.PerspectiveCamera(28, 1, 0.1, 100), out = document.createElement('canvas'), pen = out.getContext('2d', { willReadFrequently: true })
  let job = null, running = Promise.resolve(), file = null, url = '', timer = 0, raw = [null, null]

  // 動畫預覽自己一格一格播：手機開了減少動態、省電時，GIF 和影片都可能停住
  const film = el.querySelector('canvas'), stage = film.getContext('2d'); let reel = [], ticking = 0
  function stopFilm() { cancelAnimationFrame(ticking); ticking = 0; for (const c of reel) c.width = c.height = 0; reel = []; film.hidden = true; img.hidden = false }
  function keepFrame(source, i, count) {
    const c = document.createElement('canvas'); c.width = 300; c.height = Math.round(300 * source.height / source.width); c.getContext('2d').drawImage(source, 0, 0, c.width, c.height); reel[i] = c
    if (i) return
    film.width = c.width; film.height = c.height; film.hidden = false; img.hidden = true; const t0 = performance.now()
    const tick = (now) => { const f = reel[Math.floor(((now - t0) / 2400 % 1) * count)]; if (f) { stage.clearRect(0, 0, film.width, film.height); stage.drawImage(f, 0, 0) } ticking = requestAnimationFrame(tick) }
    cancelAnimationFrame(ticking); ticking = requestAnimationFrame(tick)
  }
  // 透明殼和亮光直接去背會有黑邊：同一個畫面在黑底、白底各畫一次，算出真正的透明度
  function shoot(w, h) {
    if (renderer.getPixelRatio() !== 1) renderer.setPixelRatio(1)
    if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false)
    if (out.width !== w || out.height !== h) { out.width = w; out.height = h }
    if (raw[0]?.length !== w * h * 4) raw = [new Uint8Array(w * h * 4), new Uint8Array(w * h * 4)]
    const gl = renderer.getContext(), back = phone.backdrop.visible; phone.backdrop.visible = false; renderer.shadowMap.needsUpdate = true
    for (const i of [0, 1]) { renderer.setRenderTarget(null); renderer.setClearColor(i ? 0xffffff : 0, 1); renderer.render(scene, eye); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw[i]) }
    renderer.setClearColor(0, 0); phone.backdrop.visible = back
    const image = pen.createImageData(w, h), d = image.data, [k, l] = raw
    for (let y = 0; y < h; y++) for (let x = 0, s = (h - 1 - y) * w * 4, t = y * w * 4; x < w; x++, s += 4, t += 4) {
      // 有色的透明殼三個色光透過的量不同：取最不透的當濃度，顏色從白底那張反推，殼才會是彩色的
      const a = 255 - Math.max(0, Math.min(l[s] - k[s], l[s + 1] - k[s + 1], l[s + 2] - k[s + 2])); if (a < 1) continue
      const m = 255 / a, o = 255 - a; d[t] = (l[s] - o) * m; d[t + 1] = (l[s + 1] - o) * m; d[t + 2] = (l[s + 2] - o) * m; d[t + 3] = a
    }
    pen.putImageData(image, 0, 0); return out
  }
  function pose(t, w, h, dt) {
    const a = t * 2 * Math.PI, k = (1 - Math.cos(a)) / 2, b = phone.modelId === 'b', tall = h > w
    phone.setOpenness(k); rig.position.set(0, 0, 0); rig.rotation.set(0.075 - 0.09 * k, (b ? 1 : -1) * (0.43 - 0.23 * k) + 0.12 * Math.sin(a), -0.135 + 0.092 * k, 'ZXY'); phone.update(dt, t * 2.4)
    eye.aspect = w / h; eye.position.set(0, tall ? -0.06 : -0.42, (tall ? 11.5 : 13) * (b ? 0.94 : 1)); eye.updateProjectionMatrix()
  }
  async function make(signal) {
    const { kind, size, bg } = want, animated = kind === 'gif', at = kind === 'shut' ? 0 : 0.5
    let settled = false
    const draw = (t, w, h) => {
      // 吊飾先晃到穩，動畫頭尾才接得起來
      if (!settled) { settled = true; for (let i = 0; i < 72; i++) pose(animated ? (i % 36) / 36 : at, w, h, 1 / 15) }
      pose(animated ? t : at, w, h, 1 / 15); return shoot(w, h)
    }
    const o = { size, background: bg, caption: text.value.trim(), signal, onProgress: (p) => { if (animated && !signal.aborted) note.textContent = `做動畫 ${Math.round(p * 100)}%` } }
    if (!animated) return makeImage(draw, o)
    o.onFrame = (c, i, count) => { if (!signal.aborted) keepFrame(c, i, count) }
    // 影片傳到 LINE、IG 才會動；這支手機做不了，或背景要透明，就做 GIF
    if (bg !== 'transparent' && await canVideo().catch(() => false)) { try { return await makeVideo(draw, o) } catch (e) { if (signal.aborted) throw e; console.warn('影片做不了，改做 GIF', e); settled = false } }
    return makeGif(draw, o)
  }
  function drop() { file = null; go.disabled = save.disabled = true; if (url) { const old = url; url = ''; setTimeout(() => URL.revokeObjectURL(old), 1000) } }
  // 一改選項就重做一張：分享鈕按下去時檔案已經好了，瀏覽器才准跳出分享選單
  function remake(wait = 0) {
    job?.abort(); const mine = job = new AbortController(); clearTimeout(timer); drop(); stopFilm(); view.setAttribute('aria-busy', 'true')
    el.querySelectorAll('[data-kind],[data-size],[data-bg]').forEach((b) => { const k = Object.keys(want).find((x) => b.dataset[x]); b.setAttribute('aria-pressed', want[k] === b.dataset[k]) })
    timer = setTimeout(() => { running = running.then(async () => {
      if (mine.signal.aborted) return
      note.textContent = want.kind === 'gif' ? '做動畫 0%' : ''
      try {
        const blob = await make(mine.signal); if (mine.signal.aborted) return
        file = new File([blob], `我的手機.${{ 'video/mp4': 'mp4', 'image/gif': 'gif' }[blob.type] ?? 'png'}`, { type: blob.type }); url = URL.createObjectURL(blob); if (want.kind !== 'gif') { img.src = url; await img.decode().catch(() => {}) } if (mine.signal.aborted) return
        note.textContent = ''; view.setAttribute('aria-busy', 'false'); go.disabled = save.disabled = false; go.hidden = !navigator.canShare?.({ files: [file] })
      } catch (e) { if (!mine.signal.aborted) { console.warn('卡片沒做成功', e); note.textContent = '沒做成功，換個選項再試一次' } }
    }) }, wait)
  }
  el.querySelectorAll('[data-kind],[data-size],[data-bg]').forEach((b) => { b.onclick = () => { for (const k in want) if (b.dataset[k]) want[k] = b.dataset[k]; remake() } })
  text.oninput = () => remake(500)
  save.onclick = () => { const a = document.createElement('a'); a.href = url; a.download = file.name; a.click() }
  go.onclick = async () => { try { await navigator.share({ files: [file] }) } catch (e) { if (e.name !== 'AbortError') save.click() } }
  el.querySelector('.px-close').onclick = () => el.close()
  const api = {
    el, get active() { return el.open || closing }, get file() { return file },
    show() { if (el.open || closing) return; before(); want.bg = phone.modelId; opened = phone.opening; img.removeAttribute('src'); el.showModal(); remake() },
    hide() { if (el.open) el.close() },
  }
  let opened = false, closing = false
  el.addEventListener('close', async () => { closing = true; job?.abort(); clearTimeout(timer); await running; drop(); stopFilm(); raw = [null, null]; out.width = out.height = 1; phone.setOpenness(opened ? 1 : 0); closing = false; after() })
  return api
}

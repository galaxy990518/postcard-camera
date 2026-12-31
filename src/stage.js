// 首頁的小幫手，由「總管」分頁維護：滾輪／兩指推近、操作提示、流暢度自動切換
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// 推近：0 是平常，1 是最近
export function createDolly(el, { active, onUse }) {
  let goal = 0, now = 0, span = 0; const touches = new Map()
  el.addEventListener('wheel', (e) => { if (!active()) return; e.preventDefault(); goal = clamp(goal - e.deltaY * (e.deltaMode ? 0.03 : 0.0012), 0, 1); onUse?.() }, { passive: false })
  const dist = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }
  el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) span = dist() })
  addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return
    touches.set(e.pointerId, [e.clientX, e.clientY])
    if (touches.size === 2 && active()) { const d = dist(); goal = clamp(goal + (d - span) / Math.min(innerWidth, innerHeight) * 1.6, 0, 1); span = d; onUse?.() }
  })
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => touches.delete(e.pointerId))
  return { pinching: () => touches.size > 1, set(v) { goal = clamp(v, 0, 1) }, get value() { return now }, update(dt) { if (!active()) goal = 0; now += (goal - now) * (1 - Math.exp(-dt * 5)); return now } }
}

// 第一次來的操作提示，碰過或 9 秒後消失
export function createHint(text) {
  const el = document.createElement('p'); el.textContent = text
  el.style.cssText = `position:fixed;left:50%;bottom:calc(clamp(18px,2.5vw,44px) + ${innerWidth < innerHeight ? '74px' : '6px'} + env(safe-area-inset-bottom));transform:translate(-50%,12px);margin:0;padding:.6em 1.1em;border-radius:99px;background:rgb(255 255 255/.94);color:#1d1640;font:600 14px/1.3 'LXGW WenKai TC','PingFang TC','Microsoft JhengHei',sans-serif;white-space:nowrap;opacity:0;transition:opacity .5s,transform .5s;pointer-events:none;z-index:2;box-shadow:0 4px 14px rgb(0 0 0/.18)`
  document.body.append(el); let gone = false
  const hide = () => { if (gone) return; gone = true; el.style.opacity = 0; el.style.transform = 'translate(-50%,12px)'; setTimeout(() => el.remove(), 600) }
  return { show() { if (gone) return; el.style.opacity = 1; el.style.transform = 'translate(-50%,0)'; setTimeout(hide, 9000) }, hide }
}

// 連續 2.5 秒太慢就降一級，不自動升回去，免得一直跳
export function createGovernor(apply, first = 'high') {
  const LEVELS = ['high', 'mid', 'low']; let level = LEVELS.indexOf(first), calm = 0, slow = 0, n = 0, sum = 0
  apply(LEVELS[level])
  return {
    get level() { return LEVELS[level] }, set(id) { level = LEVELS.indexOf(id); apply(id) },
    rest(sec = 1.5) { calm = Math.max(calm, sec) }, // 換主題、開場這種本來就會頓的時候不算
    frame(ms) {
      if (document.hidden || ms > 400) return
      if (calm > 0) { calm -= ms / 1000; n = sum = 0; return }
      n++; sum += ms
      if (sum < 500) return
      slow = sum / n > 25 ? slow + sum : Math.max(0, slow - sum); n = sum = 0 // 平均低於每秒 40 張
      if (slow > 2500 && level < 2) { slow = 0; calm = 1.5; apply(LEVELS[++level]) }
    },
  }
}

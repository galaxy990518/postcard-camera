// 手機的「配色」和「鑰匙圈」面板，由「總管」分頁維護。每支手機各存各的，照片只存在這個瀏覽器
import { charms, chains, thumb } from './phone/charms/index.js'

const KEEP = 'postcard-phone-look', PARTS = [['body', '機身'], ['accent', '透明窗'], ['keys', '數字鍵'], ['nav', '大鍵']]
const NAVS = [['round', '圓形'], ['heart', '愛心'], ['star', '星星'], ['flower', '花朵'], ['butterfly', '蝴蝶']], PLAIN = { body: null, accent: null, keys: null, nav: 'round' }
const read = () => { try { const o = JSON.parse(localStorage.getItem(KEEP)); return o && typeof o === 'object' ? o : {} } catch { return {} } }
const pick = (list) => list[Math.floor(Math.random() * list.length)]

export const CSS = `
.pl-set{display:inline-flex;align-items:center;gap:7px}.pl-set i{display:flex}.pl-set b{width:13px;height:13px;border-radius:50%;background:var(--c);box-shadow:0 0 0 1.5px #fff;margin-left:-4px}.pl-set b:first-child{margin-left:0}
.pd .pl-any{position:relative;width:36px;height:36px;flex:none;border-radius:50%;background:conic-gradient(#ff4d6d,#ffd23f,#5be37d,#3ec6ff,#8a5cff,#ff4d6d);cursor:pointer}.pl-any input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.pl-any[data-on]{box-shadow:0 0 0 3px #fff,0 0 0 5px #1d1640}.pl-any:focus-within{outline:3px solid #f0298c;outline-offset:2px}
.pd .pl-charm{width:58px;height:58px;min-height:58px;padding:3px;border-radius:18px}.pl-charm img{width:100%;height:100%;object-fit:contain;display:block}.pd .pl-charm[aria-pressed=true]{background:#fff;box-shadow:inset 0 0 0 3px #1d1640}
.pd .pl-photo{position:relative;display:inline-flex;align-items:center;border-radius:99px;background:#efeaf6;min-height:40px;padding:0 .95em;white-space:nowrap;flex:none}.pl-photo input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:0;cursor:pointer}.pl-photo:focus-within{outline:3px solid #f0298c}
.pl-scroll{overflow-x:auto;scrollbar-width:none;padding:3px 2px;margin:-3px -2px}.pl-scroll::-webkit-scrollbar{display:none}.pd-colors.pl-scroll{padding:6px 5px;margin:-6px 0}`

export function createDressing({ phone, say, onPart }) {
  const kept = read(); let id = phone.modelId, part = 'body', photo = null
  const mine = () => (kept[id] ??= {}), store = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)) } catch { say('這個瀏覽器存不了，關掉網頁就會不見') } }
  const button = (text, on, f, name = '') => { const b = document.createElement('button'); b.type = 'button'; if (text) b.textContent = text; b.className = name; if (on !== undefined) b.setAttribute('aria-pressed', !!on); b.onclick = f; return b }
  const rows = (n) => { const el = document.createElement('div'); el.className = 'pd-pane'; el.append(...Array.from({ length: n }, () => { const r = document.createElement('div'); r.className = 'pd-row'; return r })); return el }
  const look = rows(3), charm = rows(3), [sets, parts, dyes] = look.children, [pendants, strings, tints] = charm.children
  sets.classList.add('pl-scroll'); pendants.classList.add('pl-scroll'); strings.classList.add('pl-scroll'); parts.classList.add('pl-scroll'); dyes.classList.add('pd-colors', 'pl-scroll'); tints.classList.add('pd-colors', 'pl-scroll')
  // 重畫一列時留在原本捲到的位置
  const fill = (row, list) => { const at = row.scrollLeft; row.replaceChildren(...list); row.scrollLeft = at }
  const dot = (hex, on, name, f) => { const b = button('', on, f, 'pd-color'); b.style.setProperty('--c', hex); b.setAttribute('aria-label', name); return b }
  const same = (a, b) => PARTS.every(([k]) => (a[k] ?? PLAIN[k]) === (b[k] ?? PLAIN[k]))
  function any(value, on, f) { const l = document.createElement('label'), i = document.createElement('input'); l.className = 'pl-any'; l.title = '自己調'; if (on) l.dataset.on = ''; i.type = 'color'; i.value = /^#[0-9a-f]{6}$/i.test(value) ? value : '#ff66aa'; i.setAttribute('aria-label', '自己調顏色'); i.oninput = () => f(i.value, false); i.onchange = () => f(i.value, true); l.append(i); return l }

  // —— 配色 ——
  function wear(next, redraw = true) { const m = mine(); m.look = { ...PLAIN, ...m.look, ...next }; if (same(m.look, PLAIN)) delete m.look; phone.setLook({ ...PLAIN, ...m.look }); if (redraw) { store(); drawLook() } }
  function drawLook() {
    const p = phone.palettes, now = { ...PLAIN, ...mine().look }, hex = (k, v) => p[k].find((c) => c.id === v)?.hex ?? v
    fill(sets, [button('原廠', same(now, PLAIN), () => wear(PLAIN)), ...p.sets.map((s) => { const b = button('', same(now, s.look), () => wear(s.look), 'pl-set'), i = document.createElement('i'); i.append(...['body', 'accent', 'keys'].map((k) => { const d = document.createElement('b'); d.style.setProperty('--c', hex(k, s.look[k])); return d })); b.append(i, s.name); return b })])
    fill(parts, [...PARTS.map(([k, name]) => button(name, part === k, () => { part = k; onPart(k); drawLook() })), button('幫我配', undefined, surprise)])
    fill(dyes, part === 'nav' ? NAVS.map(([k, name]) => button(name, now.nav === k, () => wear({ nav: k }))) : [button('原廠', !now[part], () => wear({ [part]: null })), ...p[part].map((c) => dot(c.hex, now[part] === c.id, c.name, () => wear({ [part]: c.id }))), any(now[part], now[part]?.startsWith('#'), (v, done) => wear({ [part]: v }, done))])
  }
  // 一次換一整套，連鑰匙圈一起
  function surprise() { const now = { ...PLAIN, ...mine().look }, s = pick(phone.palettes.sets.filter((x) => !same(x.look, now))), c = pick(charms.filter((x) => !x.id.startsWith('photo') && x.id !== mine().charm?.pendant)); wear(s.look); hang({ pendant: c.id, chain: pick(chains).id, color: pick(c.colors) }); say(`${s.name}配${c.name}，再按換一組`) }

  // —— 鑰匙圈 ——
  const paint = async () => { if (photo || !kept.photo) return photo; const i = new Image(); i.src = kept.photo; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 384; c.getContext('2d').drawImage(i, 0, 0, 384, 384); return (photo = c) }
  function hang(next, redraw = true) { const m = mine(); if (next) m.charm = { chain: 'silver', ...m.charm, ...next }; else delete m.charm; phone.setCharm(m.charm ? { ...m.charm, photo } : null); if (redraw) { store(); drawCharm() } }
  const thumbs = new Map(), picture = (c, color) => { const key = c + color; if (!thumbs.has(key)) thumbs.set(key, thumb(c, color).toDataURL()); return thumbs.get(key) }
  function drawCharm() {
    const now = mine().charm, item = charms.find((c) => c.id === now?.pendant)
    fill(pendants, [button('原廠', !now, () => hang(null)), ...charms.map((c) => { const on = c === item, b = button('', on, () => hang({ pendant: c.id, color: c.colors[0] }), 'pl-charm'), i = new Image(); i.alt = ''; i.src = picture(c.id, on && now.color ? now.color : c.colors[0]); b.setAttribute('aria-label', c.name); b.title = c.name; b.append(i); return b })])
    const l = document.createElement('label'), f = document.createElement('input'); l.className = 'pl-photo'; f.type = 'file'; f.accept = 'image/*'; f.setAttribute('aria-label', '放照片做掛牌'); f.onchange = () => { const x = f.files[0]; f.value = ''; if (x) usePhoto(x) }; l.append(f, kept.photo ? '換照片' : '放照片')
    fill(strings, [...chains.map((c) => button(c.name, now?.chain === c.id, () => hang({ pendant: item?.id ?? 'heart', color: now?.color ?? charms[0].colors[0], chain: c.id }))), l])
    fill(tints, (item ?? charms[0]).colors.map((c, i) => dot(c, now && now.color === c, `顏色 ${i + 1}`, () => hang({ pendant: item?.id ?? 'heart', color: c }))).concat(any(now?.color ?? '', false, (v, done) => hang({ pendant: item?.id ?? 'heart', color: v }, done))))
  }
  async function usePhoto(file) {
    try {
      const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), n = Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = 384
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 384, 384); x.drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, 384, 384); b.close()
      photo = c; kept.photo = c.toDataURL('image/jpeg', 0.85); const now = mine().charm?.pendant
      hang(now?.startsWith('photo') ? {} : { pendant: 'photo-heart', color: charms.find((k) => k.id === 'photo-heart').colors[0] }); say('照片掛上去了，外框可以換')
    } catch { say('這張照片打不開，換一張試試') }
  }

  const api = {
    look, charm, draw() { drawLook(); drawCharm() },
    // 換上哪一支，就穿那一支存好的樣子
    async wear(next) { id = next; const m = mine(); phone.setLook({ ...PLAIN, ...m.look }); if (m.charm?.pendant?.startsWith('photo')) await paint().catch(() => {}); if (id === next) phone.setCharm(m.charm ? { ...m.charm, photo } : null) },
  }
  return api
}

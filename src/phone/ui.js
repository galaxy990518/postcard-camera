import { display } from './ui/display.js'
import { dither } from './ui/photo.js'
import { drawMain, drawOuter, skins } from './ui/scenes.js'

const states = ['off', 'idle', 'boot', 'menu', 'call', 'talk', 'album']
const clamp = (v, max) => Math.min(max, Math.max(0, v))

// photo 是桌布，photos 是相簿的 CanvasImageSource 陣列。未指定相簿時沿用單張桌布。
// 與 screen.js 相同，改狀態後呼叫 update(dt 秒)，回傳 1 主、2 外、3 兩者、0 沒有變化。
export function createPhoneUI({ skin = 'c' } = {}) {
  const main = display(), outer = display()
  const info = {
    state: 'idle', since: 0, pick: 0, index: 0, photo: null, photos: [],
    name: '小泡泡', now: null, battery: .8, signal: 4,
  }
  let theme, dirty = 3, minute, frame = -1, albumSource = null
  let wallpaper, slide, disposed = false

  function setSkin(id) {
    if (disposed || !Object.hasOwn(skins, id) || theme === skins[id]) return
    theme = skins[id]
    main.resize(...theme.main)
    outer.resize(...theme.outer)
    wallpaper = slide = null
    dirty = 3
  }
  setSkin(Object.hasOwn(skins, skin) ? skin : 'c')

  function go(state) {
    if (info.state !== state || state === 'boot') {
      info.since = 0
      info.state = state
      frame = -1
    }
    dirty = 3
  }

  function setState(state, data = {}) {
    if (disposed || !states.includes(state)) return
    if (data.photo !== undefined) {
      info.photo = data.photo
      wallpaper = null
    }
    if (data.photos !== undefined) albumSource = data.photos?.filter(Boolean) ?? null
    if (data.photos !== undefined || data.photo !== undefined && !albumSource) {
      info.photos = albumSource ?? (info.photo ? [info.photo] : [])
      info.index = 0
      slide = null
    }
    if (data.name !== undefined) info.name = String(data.name)
    if (data.now !== undefined) info.now = data.now
    if (data.battery !== undefined) info.battery = clamp(data.battery, 1)
    if (data.signal !== undefined) info.signal = clamp(Math.round(data.signal), 4)
    go(state)
  }

  function key(k) {
    if (disposed) return
    if (k === 'softLeft') k = 'softL'
    if (k === 'softRight' || k === 'clr') k = 'softR'
    const ok = k === 'ok' || k === 'softL'
    const back = k === 'end' || k === 'softR'
    switch (info.state) {
      case 'idle':
        if (ok) go('menu')
        else if (k === 'softR') go('album')
        break
      case 'menu': {
        if (back) return go('idle')
        if (ok && info.pick === 1) return go('album')
        const col = info.pick % 3, row = Math.floor(info.pick / 3)
        if (k === 'left' || k === 'right') info.pick = row * 3 + (col + (k === 'left' ? 2 : 1)) % 3
        else if (k === 'up' || k === 'down') info.pick = (row + (k === 'up' ? 2 : 1)) % 3 * 3 + col
        else if (/^[1-9]$/.test(k)) info.pick = Number(k) - 1
        else return
        dirty |= 1
        break
      }
      case 'album': {
        if (back) return go('idle')
        const count = info.photos.length
        if (ok && count) return setState('idle', { photo: info.photos[info.index] })
        if (count > 1 && (k === 'left' || k === 'right')) {
          info.index = (info.index + (k === 'left' ? -1 : 1) + count) % count
          slide = null
          dirty |= 1
        }
        break
      }
      case 'call':
        if (ok || k === 'call') return go('talk')
        if (back) go('idle')
        break
      case 'talk':
        if (back) go('idle')
        break
    }
  }

  function photoForMain() {
    const [w, h] = theme.main
    if (info.state === 'idle' && info.photo) return wallpaper ??= dither(info.photo, w, h - 46, true, theme)
    if (info.state === 'album' && info.photos.length) return slide ??= dither(info.photos[info.index], w, h - 46, false, theme)
    return null
  }

  function update(dt = 0) {
    if (disposed) return 0
    info.since += Math.max(0, dt)
    if (info.state === 'boot' && info.since >= 2.8) go('idle')
    const { state, now } = info
    const d = now == null ? new Date() : now instanceof Date ? now : new Date(now)
    if (state === 'idle' || state === 'menu' || state === 'album') {
      const stamp = Math.floor(d.getTime() / 60000)
      if (stamp !== minute) dirty |= state === 'idle' ? 3 : 2
      minute = stamp
    }
    const fps = state === 'boot' || state === 'call' ? 10 : state === 'talk' ? 1 : 4
    const f = Math.floor(info.since * fps)
    if (f !== frame) {
      if (state === 'boot' || state === 'call' || state === 'talk') dirty = 3
      if (state === 'idle' && !info.photo) dirty |= 1
      if (theme.id === 'c' && ['idle', 'menu', 'album'].includes(state)) dirty |= 2
      frame = f
    }
    if (dirty & 1) {
      drawMain(main.panel, theme, info, d, f, photoForMain())
      main.show(state === 'off')
    }
    if (dirty & 2) {
      drawOuter(outer.panel, theme, info, d, f)
      outer.show(state === 'off')
    }
    const changed = dirty
    dirty = 0
    return changed
  }

  function dispose() {
    if (disposed) return
    disposed = true
    main.dispose()
    outer.dispose()
    info.photos = []
    info.photo = albumSource = slide = wallpaper = null
  }
  return {
    main: main.canvas, outer: outer.canvas, ready: Promise.resolve(),
    get state() { return info.state },
    setState, key, update, setSkin, dispose,
  }
}

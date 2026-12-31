import { display } from './ui/display.js'
import { dither } from './ui/photo.js'
import { drawMain, drawOuter, skins } from './ui/scenes.js'
import { apps, tracks, mail } from './ui/content.js'
import { listSizes, listTop, rowSize, dialTop, dialStep } from './ui/apps.js'
import { createSnake } from './ui/snake.js'
import { feedback } from './ui/feedback.js'
import { miniFold } from './ui/art.js'

const states = ['off','idle','boot','menu','call','talk','album','phone','dial','mail','letter','music','settings','calendar','game']
const directions = ['left','right','up','down']
const clamp = (v,max) => Math.min(max,Math.max(0,v))
const calls = ['call','dial','talk']
const speed = { boot:10, call:10, dial:10, talk:1, idle:4, music:8 }

// photo 為桌布，photos 為 CanvasImageSource 陣列。u,v 由螢幕左上角算起，範圍 0～1。
// update(dt 秒) 回傳 1 主、2 外、3 兩者、0 沒有變化。外層負責執行 onAction 和 onSound。
export function createPhoneUI({ skin = 'c' } = {}) {
  const main = display(), outer = display(), effect = feedback()
  const info = {
    state:'idle', since:0, pick:0, index:0, photo:null, photos:[],
    name:'小泡泡', now:null, battery:.8, signal:4,
    row:0, read:mail.map(()=>false), playing:-1, tones:false,
    number:'', outgoing:false, offset:0, game:createSnake(),
  }
  let theme, dirty = 3, minute, frame = -1, albumSource = null
  let wallpaper, slide, disposed = false, rendered = false
  let backTo = 'idle', remaining = 0, ringing = false
  const sound = (type,data) => ui.onSound?.(type,data)
  const action = name => { ui.onAction?.(name); return true }

  function setSkin(id) {
    if (disposed || !Object.hasOwn(skins,id) || theme === skins[id]) return
    theme = skins[id]
    main.resize(...theme.main)
    outer.resize(...theme.outer)
    wallpaper = slide = null
    rendered = false
    effect.reset()
    dirty = 3
  }
  setSkin(Object.hasOwn(skins,skin) ? skin : 'c')

  function stop() {
    const audible = info.playing >= 0 || ringing
    info.playing = -1
    ringing = false
    remaining = 0
    if (audible) sound('stop')
  }

  function go(state, area) {
    const old = info.state
    if (state !== old || state === 'boot') {
      if (rendered && state !== 'off' && old !== 'off') effect.start(main.panel,area,true,theme)
      else effect.reset()
      stop()
      if (old === 'menu' || old === 'idle') backTo = old
      if (state === 'game') info.game.reset()
      if (state === 'calendar') info.offset = 0
      if (state === 'phone') info.number = ''
      if (listSizes[state] && !(state === 'mail' && old === 'letter')) info.row = 0
      if (state === 'letter' && old !== 'mail') info.row = 0
      info.outgoing = state === 'dial' || state === 'talk' && old === 'dial'
      info.state = state
      info.since = 0
      frame = -1
    }
    dirty = 3
    return true
  }

  function setState(state,data = {}) {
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
    if (data.battery !== undefined) info.battery = clamp(data.battery,1)
    if (data.signal !== undefined) info.signal = clamp(Math.round(data.signal),4)
    go(state)
  }

  function play() {
    const same = info.playing === info.row
    stop()
    if (!same) {
      info.playing = info.row
      const notes = tracks[info.row][1]
      remaining = notes.reduce((sum,[,duration])=>sum+duration,0)
      sound('play',notes)
    }
    return true
  }
  function call(incoming,area) {
    go(incoming ? 'call' : 'dial',area)
    ringing = true
    sound('call')
    return true
  }
  function choose(area) {
    switch (info.state) {
      case 'menu': {
        const app = apps[info.pick]
        if (app === 'camera' || app === 'deco') return action(app)
        return go(app,area)
      }
      case 'mail':
        info.read[info.row] = true
        return go('letter',area)
      case 'music': return play()
      case 'settings':
        if (info.row === 0) info.tones = !info.tones
        if (info.row === 1) return action('photo')
        if (info.row === 2) {
          info.photo = wallpaper = null
          return go('idle',area)
        }
        return true
      case 'album':
        if (!info.photos.length) return action('photo')
        info.photo = info.photos[info.index]
        wallpaper = null
        return go('idle',area)
    }
    return false
  }

  function handle(k,area) {
    const ok = k === 'ok' || k === 'softL'
    const back = k === 'softR' || k === 'clr'
    const dir = directions.includes(k)
    const delta = k === 'left' || k === 'up' ? -1 : 1
    const { state, pick, photos, game } = info
    if (state === 'off') return false
    if (k === 'end') return go('idle',area)
    if (state === 'boot') return go('idle',area)
    if (state === 'phone' && back && info.number) {
      info.number = info.number.slice(0,-1)
      return true
    }
    if (state === 'idle') {
      if (ok || dir) return go('menu',area)
      if (back) return go('album',area)
      if (k === 'call' || /^[0-9*#]$/.test(k)) {
        go('phone',area)
        if (k !== 'call') info.number = k
        return true
      }
      return false
    }
    if (back) {
      if (state === 'letter') return go('mail',area)
      if (state === 'menu' || calls.includes(state)) return go('idle',area)
      return go(backTo,area)
    }
    if (ok && (state === 'menu' || state === 'album' || listSizes[state])) return choose(area)
    if (dir && listSizes[state]) {
      const n = listSizes[state]
      info.row = (info.row + delta + n) % n
      return true
    }
    switch (state) {
      case 'menu': {
        const col = pick%3, row = Math.floor(pick/3)
        if (k === 'left' || k === 'right') info.pick = row*3+(col+delta+3)%3
        else if (dir) info.pick = ((row+delta+3)%3)*3+col
        else if (/^[1-9]$/.test(k)) info.pick = Number(k)-1
        else return false
        return true
      }
      case 'album':
        if (!dir || photos.length<2) return false
        info.index = (info.index+photos.length+delta)%photos.length
        slide = null
        return true
      case 'letter':
        if (!dir && !ok) return false
        info.row = (info.row+mail.length+delta)%mail.length
        info.read[info.row] = true
        return true
      case 'phone':
        if (k === 'incoming' || (ok || k === 'call') && !info.number) return call(true,area)
        if (ok || k === 'call') return call(false,area)
        if (!/^[0-9*#]$/.test(k) || info.number.length>=12) return false
        info.number += k
        return true
      case 'dial': case 'call':
        return (ok || k === 'call') && go('talk',area)
      case 'talk': return ok && go('idle',area)
      case 'calendar':
        if (ok) info.offset = 0
        else if (dir) info.offset += delta
        else return false
        return true
      case 'game':
        if (ok || k === '5') { game.toggle(); return true }
        return game.steer(({2:'up',4:'left',6:'right',8:'down'})[k] ?? k)
      default: return false
    }
  }

  function menuZone(i) {
    const step = theme.id === 'c' ? 27 : 32
    return [main.panel.w/2+(i%3-1)*(step+4)-14,16+Math.floor(i/3)*step+Math.floor(step/2)-13,28,26]
  }
  function listZone() {
    const {w,h} = main.panel, step = rowSize(h,info.state)
    return [2,listTop(info.state)+step*info.row,w-4,step-1]
  }

  function input(k,area) {
    if (disposed) return false
    const before = info.state, tones = info.tones
    const {w,h} = main.panel
    if (!area && (k === 'softL' || k === 'softR')) area = [k === 'softL' ? 0 : w-44,h-20,44,20]
    if (!area && k === 'ok' && before === 'menu') area = menuZone(info.pick)
    if (!area && k === 'ok' && listSizes[before]) area = listZone()
    if (!handle(k,area)) return false
    if (tones && info.tones) sound('key',k)
    if (info.state === before && rendered) {
      effect.reset()
      if (area) effect.start(main.panel,area,false,theme)
    }
    dirty |= 1
    return true
  }
  function key(k) {
    return input(k === 'softLeft' ? 'softL' : k === 'softRight' ? 'softR' : String(k))
  }
  function swipe(dir) {
    if (!directions.includes(dir)) return false
    if (['album','calendar','letter'].includes(info.state) && (dir==='left' || dir==='right')) {
      return input(dir==='left' ? 'right' : 'left')
    }
    return input(dir)
  }
  function tap(u,v) {
    if (disposed || ![u,v].every(x=>Number.isFinite(x) && x>=0 && x<=1)) return false
    const {w,h} = main.panel, y = Math.floor(v*h), col = Math.min(2,Math.floor(u*3))
    const {state} = info
    if (y>=h-20) return input(u<.5 ? 'softL' : 'softR')
    if (state === 'menu') {
      if (y>=h-38) return input('ok')
      const step = theme.id === 'c' ? 27 : 32
      info.pick = 3*clamp(Math.floor((y-16)/step),2)+col
      return input('ok')
    }
    if (listSizes[state]) {
      info.row = clamp(Math.floor((y-listTop(state))/rowSize(h,state)),listSizes[state]-1)
      return input('ok')
    }
    if (state === 'phone') {
      if (y>=h-40) return input('incoming',[2,h-40,w-4,19])
      const step = dialStep(h), row = clamp(Math.floor((y-dialTop)/step),3)
      return input('123456789*0#'[row*3+col],[Math.floor(col*w/3),dialTop+row*step,Math.floor(w/3),step])
    }
    if (state === 'calendar') return input(u<.4?'left':u>.6?'right':'ok',[0,15,w,20])
    if (state === 'letter') return input(u<.35?'left':'right',[0,15,w,20])
    if (state === 'album') {
      if (y>=h-33 && info.photos.length>1 && (u<.24 || u>.76)) return input(u<.5?'left':'right')
      return input('ok',[0,14,w,h-34])
    }
    if (state === 'call' || state === 'dial') return input(u<.5?'softL':'softR')
    if (state === 'talk') return input('softR')
    return input('ok')
  }

  function photoForMain() {
    const [w,h] = theme.main
    if (info.state === 'idle' && info.photo) return wallpaper ??= dither(info.photo,w,h-46,true,theme)
    if (info.state === 'album' && info.photos.length) return slide ??= dither(info.photos[info.index],w,h-46,false,theme)
    return null
  }

  function update(dt = 0) {
    if (disposed) return 0
    dt = Math.max(0,dt)
    info.since += dt
    if (info.state === 'boot' && info.since >= 2.8) go('idle')
    if (info.state === 'dial' && info.since >= 1.65) go('talk')
    if (info.playing>=0 && (remaining-=dt)<=0) { stop(); dirty |= 1 }
    if (info.state === 'game' && info.game.tick(dt,n=>sound('score',n))) dirty |= 1
    if (effect.advance(dt)) dirty |= 1
    const {state,now} = info
    const d = now == null ? new Date() : now instanceof Date ? now : new Date(now)
    const stamp = Math.floor(d.getTime()/60000)
    if (state !== 'off' && stamp !== minute) {
      if (state === 'idle' || state === 'calendar') dirty |= 1
      if (!calls.includes(state)) dirty |= 2
      minute = stamp
    }
    const f = Math.floor(info.since*(speed[state] ?? 1))
    if (f !== frame) {
      if (state === 'boot' || state === 'call' || state === 'talk') dirty = 3
      if (state === 'dial' || state === 'idle' && !info.photo || state === 'music' && info.playing>=0) dirty |= 1
      if (theme.id === 'c' && state === 'idle' && miniFold(f) !== miniFold(frame)) dirty |= 2
      frame = f
    }
    if (dirty & 1) {
      if (!effect.covered) drawMain(main.panel,theme,info,d,f,photoForMain())
      effect.apply(main.panel)
      main.show(state === 'off')
      rendered = true
    }
    if (dirty & 2) {
      drawOuter(outer.panel,theme,info,d,f)
      outer.show(state === 'off')
    }
    const changed = dirty
    dirty = 0
    return changed
  }

  function dispose() {
    if (disposed) return
    disposed = true
    stop()
    effect.dispose()
    main.dispose()
    outer.dispose()
    info.photos = []
    info.photo = albumSource = slide = wallpaper = null
  }
  const ui = {
    main:main.canvas, outer:outer.canvas, ready:Promise.resolve(),
    get state() { return info.state },
    onAction:null, onSound:null, setState, key, tap, swipe, update, setSkin, dispose,
  }
  return ui
}

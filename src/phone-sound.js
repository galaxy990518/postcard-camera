// 手機的聲音：全部用瀏覽器現場合成，沒有音檔。平常不出聲，使用者自己按播放或打開按鍵音才有。
export function createPhoneSound() {
  let ctx = null, out = null, live = []
  const ready = () => { if (!ctx) { const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return false; ctx = new A(); out = ctx.createGain(); out.gain.value = 0.09; out.connect(ctx.destination) } if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true }
  function note(hz, at, long, type = 'square') {
    if (!(hz > 0)) return
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = hz
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + 0.006); g.gain.setValueAtTime(1, at + Math.max(0.01, long * 0.7)); g.gain.linearRampToValueAtTime(0, at + long)
    o.connect(g).connect(out); o.start(at); o.stop(at + long + 0.02); live.push(o); o.onended = () => { live = live.filter((x) => x !== o); g.disconnect() }
  }
  const stop = () => { for (const o of live) try { o.stop() } catch { /* 已經停了 */ } live = [] }
  function tune(list) { stop(); let t = ctx.currentTime + 0.04; for (const [hz, long] of list) { note(hz, t, long); t += long } }
  return {
    play(type, data) {
      if (type === 'stop') return stop()
      if (!ready()) return
      const t = ctx.currentTime + 0.005
      if (type === 'key') note(1150, t, 0.045)
      else if (type === 'score') { note(880, t, 0.06); note(1320, t + 0.06, 0.09) }
      else if (Array.isArray(data) && data.length) tune(data)
      else if (type === 'call') tune([[440, 0.4], [0, 0.3], [440, 0.4]])
    },
    wake() { if (ctx?.state === 'suspended') ctx.resume().catch(() => {}) }, // iPhone 要在手指放開的當下叫醒
    stop,
  }
}

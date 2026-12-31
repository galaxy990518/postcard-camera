// 全部用 Canvas 畫：花瓣、葉子、龜背葉、柑橘切面、果皮
import * as THREE from 'three'
import { rng, mix } from './util.js'

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
const tex = (c, srgb, wrap) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})` }

// 花瓣：u 橫向、v 由花心到邊緣
export function petalTexture({ stops, vein, veinAlpha = 0.35, veins = 9, streak = 0.06, edge, edgeAlpha = 0.25, crepe = 0, mid = 0, blotch, seed = 1, size = 512 }) {
  const S = size, R = rng(seed), [c, g] = canvas(S, S), [bc, b] = canvas(S, S)
  const y = (v) => (1 - v) * S
  const gr = g.createLinearGradient(0, S, 0, 0); stops.forEach(([v, k]) => gr.addColorStop(v, k)); g.fillStyle = gr; g.fillRect(0, 0, S, S)
  b.fillStyle = '#808080'; b.fillRect(0, 0, S, S)
  if (blotch) { const q = g.createRadialGradient(S / 2, S, 0, S / 2, S, S * blotch.r); q.addColorStop(0, rgba(blotch.color, 1)); q.addColorStop(0.55, rgba(blotch.color, 0.85)); q.addColorStop(1, rgba(blotch.color, 0)); g.fillStyle = q; g.fillRect(0, 0, S, S) }
  if (edge) for (const [x0, x1, y0, y1] of [[0, S * 0.2, 0, 0], [S, S * 0.8, 0, 0], [0, 0, 0, S * 0.16]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, rgba(edge, edgeAlpha)); q.addColorStop(1, rgba(edge, 0)); g.fillStyle = q; g.fillRect(0, 0, S, S) }
  for (let i = 0; i < 420; i++) { // 縱向細紋
    const x = R() * S, v0 = R() * 0.8, len = R.range(0.1, 0.5), dark = R() < 0.5, a = streak * R()
    const path = (q) => { q.beginPath(); q.moveTo(x, y(v0)); q.quadraticCurveTo(x + R.range(-6, 6), y(v0 + len / 2), x + (x / S - 0.5) * 22, y(v0 + len)); q.stroke() }
    g.lineWidth = b.lineWidth = R.range(0.8, 3.2); g.strokeStyle = dark ? rgba(vein, a * 2) : `rgba(255,255,255,${a})`; path(g)
    b.strokeStyle = dark ? `rgba(0,0,0,${0.12 + crepe * 0.25})` : `rgba(255,255,255,${0.12 + crepe * 0.25})`; path(b)
  }
  if (crepe) for (let i = 0; i < 260; i++) { // 皺紙感
    const x = R() * S, yy = R() * S, l = R.range(20, 90); b.lineWidth = R.range(2, 7); b.strokeStyle = R() < 0.5 ? `rgba(0,0,0,${crepe * 0.2})` : `rgba(255,255,255,${crepe * 0.2})`
    b.beginPath(); b.moveTo(x, yy); b.quadraticCurveTo(x + R.range(-25, 25), yy - l / 2, x + R.range(-18, 18), yy - l); b.stroke()
  }
  const line = (pts, w, a) => {
    for (const [q, style, lw, dx] of [[g, rgba(vein, a), w, 0], [b, `rgba(0,0,0,${Math.min(0.6, a * 1.3)})`, w * 1.6, 0], [b, `rgba(255,255,255,${Math.min(0.5, a * 0.9)})`, w * 1.3, w * 1.7]]) {
      q.strokeStyle = style; q.lineWidth = lw; q.lineCap = 'round'; q.beginPath(); q.moveTo(pts[0][0] + dx, pts[0][1])
      for (let i = 1; i < pts.length; i++) q.lineTo(pts[i][0] + dx, pts[i][1]); q.stroke()
    }
  }
  const grow = (x, v, slope, w, a, depth) => {
    const pts = [[x, y(v)]]; let sl = slope
    const end = depth ? v + R.range(0.12, 0.35) : 1
    while (v < Math.min(1, end)) {
      v += 0.03; x += sl * S * 0.03 + R.range(-1, 1); sl += (x / S - 0.5) * 0.012; pts.push([x, y(v)])
      if (depth < 2 && v > 0.3 && R() < (depth ? 0.1 : 0.2)) grow(x, v, sl + R.sign() * R.range(0.25, 0.55), w * 0.6, a * 0.75, depth + 1)
    }
    line(pts, w, a)
  }
  for (let i = 0; i < veins; i++) { const u = (i + 0.5) / veins; grow(u * S + R.range(-6, 6), 0, (u - 0.5) * 0.12, R.range(1.4, 2.4) * S / 512, veinAlpha * R.range(0.7, 1), 0) }
  if (mid) { line([[S / 2, S], [S / 2, S * 0.04]], 5, mid); for (const d of [-0.09, 0.09]) line([[S / 2 + d * S * 0.4, S], [S / 2 + d * S, S * 0.3], [S / 2, S * 0.03]], 3, mid * 0.8) }
  return { map: tex(c, true), bump: tex(bc) }
}

// 葉子：v 由葉柄到葉尖，中脈在 u=0.5
export function leafTexture({ dark, base, light, vein, seed = 1, pairs = 9, slope = 0.5 }) {
  const W = 512, H = 1024, R = rng(seed), [c, g] = canvas(W, H), [bc, b] = canvas(W, H)
  const gr = g.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, base); gr.addColorStop(0.5, dark); gr.addColorStop(1, base); g.fillStyle = gr; g.fillRect(0, 0, W, H)
  b.fillStyle = '#8c8c8c'; b.fillRect(0, 0, W, H)
  for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * H, r = R.range(14, 70), q = g.createRadialGradient(x, y, 0, x, y, r); const k = R() < 0.5 ? light : dark; q.addColorStop(0, rgba(k, 0.13)); q.addColorStop(1, rgba(k, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2) }
  for (let i = -1; i < pairs; i++) for (const s of [-1, 1]) {
    const y0 = H * (1 - (i + 0.4 + (s > 0 ? 0.35 : 0) + R.range(-0.08, 0.08)) / pairs), y1 = y0 - W * 0.5 * slope * R.range(0.9, 1.15) * 1.6
    const path = (q, dy = 0) => { q.beginPath(); q.moveTo(W / 2, y0 + dy); q.bezierCurveTo(W / 2 + s * W * 0.2, y0 - 40 + dy, W / 2 + s * W * 0.36, (y0 + y1) / 2 - 10 + dy, W / 2 + s * W * 0.49, y1 + dy) }
    // 脈間鼓起
    b.lineWidth = 34; b.strokeStyle = 'rgba(255,255,255,.10)'; for (const d of [38, 52, 66]) { path(b, d); b.stroke() }
    g.lineWidth = 22; g.strokeStyle = rgba(light, 0.14); path(g); g.stroke()
    g.lineWidth = 3; g.strokeStyle = rgba(vein, 0.3); path(g); g.stroke()
    b.lineWidth = 12; b.strokeStyle = 'rgba(0,0,0,.28)'; path(b); b.stroke(); b.lineWidth = 5; b.strokeStyle = 'rgba(0,0,0,.4)'; path(b); b.stroke()
    for (let k = 0; k < 9; k++) { const t = R.range(0.15, 0.95), x = W / 2 + s * W * 0.48 * t, y = mix(y0, y1, t * t * 0.7 + t * 0.3), l = R.range(18, 44); g.lineWidth = 1.5; g.strokeStyle = rgba(vein, 0.14); g.beginPath(); g.moveTo(x, y); g.lineTo(x + R.range(-12, 12), y + l * R.sign()); g.stroke() }
  }
  const mid = g.createLinearGradient(W / 2 - 20, 0, W / 2 + 20, 0); mid.addColorStop(0, rgba(vein, 0)); mid.addColorStop(0.4, rgba(vein, 0.7)); mid.addColorStop(0.6, rgba(vein, 0.7)); mid.addColorStop(1, rgba(vein, 0))
  g.fillStyle = mid; g.beginPath(); g.moveTo(W / 2 - 20, H); g.lineTo(W / 2 + 20, H); g.lineTo(W / 2 + 4, 0); g.lineTo(W / 2 - 4, 0); g.fill()
  b.fillStyle = 'rgba(0,0,0,.45)'; b.fillRect(W / 2 - 16, 0, 32, H); b.fillStyle = 'rgba(255,255,255,.5)'; b.fillRect(W / 2 - 6, 0, 12, H)
  return { map: tex(c, true), bump: tex(bc) }
}

export function monsteraTexture({ dark, base, light, vein, seed = 1 }) {
  const S = 1024, R = rng(seed), [c, g] = canvas(S, S), [bc, b] = canvas(S, S), [ac, a] = canvas(S, S)
  const X = (u) => u * S, Y = (v) => (1 - v) * S
  const gr = g.createLinearGradient(0, S, 0, 0); gr.addColorStop(0, light); gr.addColorStop(0.35, base); gr.addColorStop(1, dark); g.fillStyle = gr; g.fillRect(0, 0, S, S)
  b.fillStyle = '#909090'; b.fillRect(0, 0, S, S); a.fillStyle = '#000'; a.fillRect(0, 0, S, S)
  a.fillStyle = '#fff'; a.beginPath(); a.moveTo(X(0.5), Y(0.14))
  for (const s of [1, -1]) {
    const x = (d) => X(0.5 + s * d)
    if (s > 0) { a.bezierCurveTo(x(0.05), Y(0.0), x(0.3), Y(-0.02), x(0.42), Y(0.2)); a.bezierCurveTo(x(0.54), Y(0.45), x(0.44), Y(0.72), x(0.26), Y(0.86)); a.bezierCurveTo(x(0.14), Y(0.94), x(0.05), Y(0.95), x(0), Y(1)) }
    else { a.bezierCurveTo(x(0.05), Y(0.95), x(0.14), Y(0.94), x(0.26), Y(0.86)); a.bezierCurveTo(x(0.44), Y(0.72), x(0.54), Y(0.45), x(0.42), Y(0.2)); a.bezierCurveTo(x(0.3), Y(-0.02), x(0.05), Y(0.0), x(0), Y(0.14)) }
  }
  a.fill()
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) {
    const v0 = 0.17 + i * 0.125 + (s > 0 ? 0.02 : 0), ang = mix(-0.15, 0.95, i / 5), len = 0.62
    const at = (t, off = 0) => [X(0.5 + s * (Math.cos(ang) * len * t - Math.sin(ang) * off)), Y(v0 + Math.sin(ang) * len * t + t * t * 0.03 + Math.cos(ang) * off)]
    const stroke = (q, w, k, off = 0) => { q.lineWidth = w; q.strokeStyle = k; q.lineCap = 'round'; q.beginPath(); for (let k2 = 0; k2 <= 10; k2++) q.lineTo(...at(k2 / 10, off * Math.min(1, k2 / 3))); q.stroke() }
    b.save(); stroke(b, 40, 'rgba(255,255,255,.14)', 0.045); stroke(b, 40, 'rgba(255,255,255,.14)', -0.045); stroke(b, 14, 'rgba(0,0,0,.4)'); b.restore()
    stroke(g, 26, rgba(light, 0.22)); stroke(g, 6, rgba(vein, 0.5))
    for (let k = 1; k < 9; k++) for (const o of [-1, 1]) { const [x0, y0] = at(k / 9), [x1, y1] = at(k / 9 + 0.07, o * 0.055); g.lineWidth = 2; g.strokeStyle = rgba(vein, 0.35); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke() }
    if (i < 5) { // 裂口：由外緣往中脈，越裡面越圓
      const st = R.range(0.24, 0.36) * (i === 0 ? 1.25 : 1), m = 0.066, w = R.range(0.02, 0.028)
      a.fillStyle = '#000'; a.beginPath(); a.moveTo(...at(1.25, m - w * 2.1)); a.lineTo(...at(st + 0.05, m - w)); a.quadraticCurveTo(...at(st - 0.06, m), ...at(st + 0.05, m + w)); a.lineTo(...at(1.25, m + w * 2.1)); a.fill()
      if (i > 0 && i < 4) { const [hx, hy] = at(0.17, m * 0.9); a.save(); a.translate(hx, hy); a.rotate(-s * ang + (s < 0 ? Math.PI : 0)); a.beginPath(); a.ellipse(0, 0, 30, 9, 0, 0, 7); a.fill(); a.restore() }
    }
  }
  g.strokeStyle = rgba(vein, 0.95); g.lineWidth = 13; g.beginPath(); g.moveTo(X(0.5), S); g.lineTo(X(0.5), 0); g.stroke()
  b.strokeStyle = 'rgba(0,0,0,.45)'; b.lineWidth = 34; b.beginPath(); b.moveTo(X(0.5), S); b.lineTo(X(0.5), 0); b.stroke(); b.strokeStyle = 'rgba(255,255,255,.6)'; b.lineWidth = 12; b.stroke()
  return { map: tex(c, true), bump: tex(bc), alpha: tex(ac) }
}

// 柑橘切面
export function citrusTexture({ rind, pith, flesh, deep, bright, segments = 11, rindW = 0.035, pithW = 0.06, seed = 1 }) {
  const S = 1024, C = S / 2, R = rng(seed), [c, g] = canvas(S, S), [bc, b] = canvas(S, S)
  g.fillStyle = rind; g.fillRect(0, 0, S, S); b.fillStyle = '#707070'; b.fillRect(0, 0, S, S)
  const disc = (q, r, k) => { q.fillStyle = k; q.beginPath(); q.arc(C, C, r, 0, 7); q.fill() }
  disc(g, C * (1 - rindW), pith); disc(b, C * (1 - rindW), '#8a8a8a')
  for (let i = 0; i < 900; i++) { const t = R() * 7, r = C * R.range(1 - rindW - pithW, 1 - rindW); g.fillStyle = `rgba(255,${220 + R() * 35 | 0},${190 + R() * 60 | 0},.35)`; g.fillRect(C + Math.cos(t) * r, C + Math.sin(t) * r, 4, 4) }
  const ro = C * (1 - rindW - pithW), ri = C * 0.075
  const jit = Array.from({ length: segments }, () => R.range(-0.07, 0.07))
  for (let i = 0; i < segments; i++) {
    const a0 = (i + jit[i]) / segments * Math.PI * 2, a1 = (i + 1 + jit[(i + 1) % segments]) / segments * Math.PI * 2, am = (a0 + a1) / 2, gap = 7
    const P = (r, a) => [C + Math.cos(a) * r, C + Math.sin(a) * r]
    const outline = (q) => {
      const go = gap / ro, gi = Math.min((a1 - a0) * 0.45, gap / ri / 1.2), rr = ro * 0.1
      q.beginPath(); q.moveTo(...P(ri * 1.1, am)); q.lineTo(...P(ri * 1.9, a0 + gi * 0.6)); q.lineTo(...P(ro - rr, a0 + go)); q.quadraticCurveTo(...P(ro, a0 + go), ...P(ro, a0 + go + 0.09))
      q.arc(C, C, ro, a0 + go + 0.09, a1 - go - 0.09); q.quadraticCurveTo(...P(ro, a1 - go), ...P(ro - rr, a1 - go)); q.lineTo(...P(ri * 1.9, a1 - gi * 0.6)); q.closePath()
    }
    const gr = g.createRadialGradient(C, C, ri, C, C, ro); gr.addColorStop(0, bright); gr.addColorStop(0.3, flesh); gr.addColorStop(0.85, deep); gr.addColorStop(1, flesh)
    g.save(); outline(g); g.fillStyle = gr; g.fill(); g.clip(); b.save(); outline(b); b.fillStyle = '#909090'; b.fill(); b.clip()
    for (let k = 0; k < 190; k++) { // 果粒：朝中心的水滴
      const r = ri + (ro - ri) * Math.sqrt(R.range(0.02, 1)), a = R.range(a0, a1), len = R.range(26, 62) * (0.5 + r / ro * 0.6), w = R.range(5, 11) * (0.45 + r / ro * 0.7)
      const [x, y] = P(r, a), rot = mix(a, am, 0.35)
      for (const q of [g, b]) { q.save(); q.translate(x, y); q.rotate(rot); q.beginPath(); q.moveTo(-len, 0); q.quadraticCurveTo(0, -w * 1.3, len * 0.45, -w * 0.7); q.quadraticCurveTo(len * 0.75, 0, len * 0.45, w * 0.7); q.quadraticCurveTo(0, w * 1.3, -len, 0) }
      const t = R(); g.fillStyle = rgba(t < 0.3 ? bright : t < 0.6 ? flesh : deep, 0.7); g.fill(); g.lineWidth = 1.6; g.strokeStyle = rgba(bright, 0.5); g.stroke()
      g.beginPath(); g.ellipse(len * 0.25, -w * 0.25, len * 0.16, w * 0.18, 0, 0, 7); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill()
      const q = b.createRadialGradient(len * 0.15, 0, 0, len * 0.15, 0, len * 0.7); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(40,40,40,.55)'); b.fillStyle = q; b.fill()
      g.restore(); b.restore()
    }
    // 果肉邊緣往下凹：靠隔膜的地方深，外緣一圈亮
    for (const [w, al] of [[44, 0.22], [22, 0.3]]) { outline(g); g.lineWidth = w; g.strokeStyle = rgba(deep, al); g.stroke(); outline(b); b.lineWidth = w; b.strokeStyle = `rgba(0,0,0,${al})`; b.stroke() }
    g.restore(); b.restore()
    outline(g); g.lineWidth = 3.5; g.strokeStyle = rgba(pith, 0.8); g.stroke()
  }
  disc(g, ri * 0.75, pith)
  return { map: tex(c, true), bump: tex(bc) }
}

// 果皮：細小凹點（依緯度補正，不會在兩端拉長）
export function rindTexture({ base, light, dark, seed = 1 }) {
  const W = 1024, H = 512, R = rng(seed), [c, g] = canvas(W, H), [bc, b] = canvas(W, H)
  g.fillStyle = base; g.fillRect(0, 0, W, H); b.fillStyle = '#a0a0a0'; b.fillRect(0, 0, W, H)
  for (let i = 0; i < 90; i++) { const x = R() * W, y = R() * H, r = R.range(40, 140); for (const dx of [-W, 0, W]) { const q = g.createRadialGradient(x + dx, y, 0, x + dx, y, r); const k = R() < 0.55 ? light : dark; q.addColorStop(0, rgba(k, 0.16)); q.addColorStop(1, rgba(k, 0)); g.fillStyle = q; g.fillRect(x + dx - r, y - r, r * 2, r * 2) } }
  for (let i = 0; i < 5200; i++) {
    const v = Math.acos(R.range(-1, 1)) / Math.PI, x = R() * W, y = v * H, r = R.range(1.6, 4), sx = Math.min(14, 1 / Math.max(0.05, Math.sin(v * Math.PI)))
    b.fillStyle = `rgba(0,0,0,${R.range(0.2, 0.5)})`; b.beginPath(); b.ellipse(x, y, r * sx, r, 0, 0, 7); b.fill()
    g.fillStyle = rgba(dark, 0.22); g.beginPath(); g.ellipse(x, y, r * sx * 0.7, r * 0.7, 0, 0, 7); g.fill()
  }
  return { map: tex(c, true, true), bump: tex(bc, false, true) }
}

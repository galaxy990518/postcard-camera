// 用 Canvas 畫葉子、枝條、花、椰子樹：反射環境、牆上樹影和前景失焦植物共用
export function leaf(ctx, x, y, len, wid, ang, fill, vein) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
  ctx.beginPath(); ctx.moveTo(0, 0)
  ctx.bezierCurveTo(len * 0.18, -wid * 0.62, len * 0.6, -wid * 0.62, len, 0)
  ctx.bezierCurveTo(len * 0.66, wid * 0.5, len * 0.22, wid * 0.62, 0, 0)
  if (Array.isArray(fill)) { const g = ctx.createLinearGradient(0, -wid * 0.5, len * 0.4, wid * 0.5); fill.forEach((c, i) => g.addColorStop(i / (fill.length - 1), c)); ctx.fillStyle = g } else ctx.fillStyle = fill
  ctx.fill()
  if (vein) { ctx.strokeStyle = vein; ctx.lineWidth = Math.max(1, wid * 0.05); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -wid * 0.06, len * 0.95, 0); ctx.stroke() }
  ctx.restore()
}

// 從 (x,y) 往 ang 方向長的一根枝條，葉子左右互生，可再分枝
export function branch(ctx, r, x, y, ang, len, o, depth = 0) {
  const { leafLen, leafWid, fill, stem, steps = 9, bend = 0.35 } = o
  const seg = len / steps; let a = ang
  const b = (r() - 0.5) * 2 * bend
  for (let i = 0; i < steps; i++) {
    const nx = x + Math.cos(a) * seg, ny = y + Math.sin(a) * seg
    ctx.strokeStyle = stem; ctx.lineWidth = Math.max(1.2, leafWid * 0.13 * (1 - i / steps) + 1); ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke()
    x = nx; y = ny; a += b / steps + (r() - 0.5) * 0.12
    const side = i % 2 ? 1 : -1, s = (0.72 + r() * 0.42) * (1 - 0.25 * (i / steps))
    if (depth < (o.depth ?? 1) && i > 0 && i < steps - 2 && r() < (o.split ?? 0.45)) branch(ctx, r, x, y, a + side * (0.55 + r() * 0.4), len * 0.52, { ...o, steps: Math.max(4, Math.round(steps * 0.55)) }, depth + 1)
    else leaf(ctx, x, y, leafLen * s, leafWid * s, a + side * (0.6 + r() * 0.5), fill)
  }
  leaf(ctx, x, y, leafLen, leafWid, a, fill)
}

export function flower(ctx, x, y, R, o) {
  const { petals = 5, colors, center = '#ffd21f', rot = 0, squash = 0.8, wide = 0.62 } = o
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot * 0.3); ctx.scale(1, squash)
  for (let i = 0; i < petals; i++) {
    ctx.save(); ctx.rotate(rot + (i / petals) * Math.PI * 2)
    const g = ctx.createRadialGradient(0, 0, R * 0.05, R * 0.35, 0, R * 0.85); colors.forEach((c, k) => g.addColorStop(k / (colors.length - 1), c))
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0)
    ctx.bezierCurveTo(R * 0.25, -R * wide, R * 0.85, -R * wide * 1.05, R, -R * 0.08)
    ctx.bezierCurveTo(R * 0.98, R * wide * 0.9, R * 0.3, R * wide * 0.8, 0, 0); ctx.fill(); ctx.restore()
  }
  ctx.fillStyle = center; ctx.beginPath(); ctx.arc(0, 0, R * 0.16, 0, 7); ctx.fill()
  ctx.restore()
}

export function palm(ctx, r, x, y, h, color) {
  const tx = x + h * (r() - 0.5) * 0.5
  ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = h * 0.045
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y - h * 0.6, tx, y - h); ctx.stroke()
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI * 1.08 + (i / 10) * Math.PI * 1.16, L = h * (0.42 + r() * 0.14)
    for (let k = 1; k < 16; k++) {
      const t = k / 16, px = tx + Math.cos(a) * L * t, py = y - h + Math.sin(a) * L * t + L * 0.75 * t * t
      const l = L * 0.3 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12))
      ctx.lineWidth = Math.max(0.8, h * 0.011); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * l * 0.6 - l * 0.1, py + l); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * l * 0.7, py - l * 0.25); ctx.stroke()
    }
  }
}

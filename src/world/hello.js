// 巨大的 HELLO。字形輪廓取自 Archivo Black（OFL 授權），做成幾何，放多大都銳利。
import * as THREE from 'three'

const GLYPHS = {
  H: { x0: 74, x1: 759, d: 'M538 0V261H295V0H74V688H295V437H538V688H759V0Z' },
  E: { x0: 74, x1: 676, d: 'M74 688H669V523H295V428H615V270H295V165H676V0H74Z' },
  L: { x0: 74, x1: 648, d: 'M74 688H295V176H648V0H74Z' },
  O: { x0: 45, x1: 788, d: 'M788 344Q788 170 691 79Q594 -12 416 -12Q238 -12 141.5 78.5Q45 169 45 344Q45 519 141.5 609.5Q238 700 416 700Q594 700 691 609Q788 518 788 344ZM271 376V312Q271 239 308 196Q345 153 416 153Q487 153 524.5 196Q562 239 562 312V376Q562 449 524.5 492Q487 535 416 535Q345 535 308 492Q271 449 271 376Z' },
}
const CAP = 688, GAP = 72

function outline(d, dx) {
  const paths = []; let p, x = 0, y = 0
  for (const [, c, a] of d.matchAll(/([MHVLQZ])([^MHVLQZ]*)/g)) {
    const n = a.trim() ? a.trim().split(/\s+/).map(Number) : []
    if (c === 'M') { p = new THREE.Path(); paths.push(p); [x, y] = n; p.moveTo(x + dx, y) }
    if (c === 'H') { x = n[0]; p.lineTo(x + dx, y) }
    if (c === 'V') { y = n[0]; p.lineTo(x + dx, y) }
    if (c === 'L') { [x, y] = n; p.lineTo(x + dx, y) }
    if (c === 'Q') { p.quadraticCurveTo(n[0] + dx, n[1], n[2] + dx, n[3]); x = n[2]; y = n[3] }
  }
  const s = new THREE.Shape(); s.curves = paths[0].curves; s.currentPoint = paths[0].currentPoint; s.holes = paths.slice(1)
  return s
}

export function createHello() {
  const shapes = []; let x = 0
  for (const ch of 'HELLO') { const g = GLYPHS[ch]; shapes.push(outline(g.d, x - g.x0)); x += g.x1 - g.x0 + GAP }
  const width = x - GAP
  const geo = new THREE.ShapeGeometry(shapes, 20); geo.translate(-width / 2, -CAP, 0); geo.scale(1 / width, 1 / width, 1) // 寬 1，上緣在 y=0
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, toneMapped: false, fog: false })
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'HELLO'; mesh.renderOrder = -10
  const Z = -2.3, base = new THREE.Vector3(), cur = new THREE.Vector2()
  let unit = 1, goal = 1
  return {
    mesh,
    fade(k) { goal = k },
    // unit：在字的深度，畫面高度等於幾單位
    resize(camera) {
      const a = camera.aspect; unit = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - Z)
      const tall = a < 0.9, w = tall ? a * 0.9 : Math.min(a * 0.952, 2.05), h0 = (w * CAP) / width
      const h = tall ? Math.max(h0 * 1.9, 0) : Math.min(h0, 0.34)
      mesh.scale.set(w * unit, (h / h0) * w * unit, 1)
      base.set(0, (tall ? 0.312 : 0.472) * unit, Z)
    },
    update(dt, ptr) {
      mat.opacity = Math.abs(goal - mat.opacity) < 0.002 ? goal : mat.opacity + (goal - mat.opacity) * Math.min(1, dt * 4)
      cur.x += (ptr.x - cur.x) * Math.min(1, dt * 3); cur.y += (ptr.y - cur.y) * Math.min(1, dt * 3)
      mesh.position.set(base.x - cur.x * 0.011 * unit, base.y - cur.y * 0.008 * unit, base.z)
    },
    dispose() { geo.dispose(); mat.dispose() },
  }
}

// 畫面下緣失焦的植物：畫在 Canvas 上再模糊，貼在鏡頭前面，跟著滑鼠有視差
import * as THREE from 'three'
import { canvas, rng, blurCanvas, smooth } from './util.js'
import { leaf, flower } from './draw.js'
import { job } from './jobs.js'

const GREEN = [['#b6e04a', '#3f9a22', '#14591c'], ['#8fd43c', '#2f8a20', '#0d4a18'], ['#d4ec62', '#5cad28', '#1c661d']]
const STYLE = {
  orchard: { leaves: GREEN, flowers: [{ colors: ['#b3003f', '#ff2f86', '#ff8fbe'], center: '#ffc21a', R: 88 }, { colors: ['#e01060', '#ff5a9e', '#ffb3d0'], center: '#ffd84a', R: 70 }], leafLen: 190, leafWid: 82 },
  island: { leaves: [['#c9ec58', '#4fa626', '#17601f'], ['#7fce3e', '#24822a', '#0a4a22'], ['#a6e052', '#379a2a', '#12561f']], flowers: [{ colors: ['#a8003c', '#ff3d78', '#ff97b4'], center: '#ffd21f', R: 112 }, { colors: ['#d81a52', '#ff5f8a', '#ffb0c4'], center: '#ffe14d', R: 84 }], leafLen: 250, leafWid: 74 },
  sunset: { leaves: [['#9ccf4a', '#3c8a30', '#1c4a2c'], ['#7bb848', '#2c7238', '#17402e']], flowers: [{ colors: ['#ffd23a', '#2f55ee', '#7fa4ff'], center: '#ffc21a', R: 98 }, { colors: ['#6a0fae', '#9a3ae6', '#c98cff'], center: '#ffd84a', R: 82 }, { colors: ['#c4006e', '#ff2f9a', '#ff8fce'], center: '#ffe07a', R: 50 }], leafLen: 170, leafWid: 66 },
}
// y2k 用愛心和星星代替花：[形狀, x, y, 大小, 轉多少, 顏色]
const TOYS = [
  [['heart', 205, 285, 168, -0.25, ['#ffc4ec', '#ff4fbd', '#d8008c']], ['star', 400, 345, 84, 0.2, ['#eadcff', '#b487ff', '#7a3cf0']]],
  [], // 中間留空
  [['star', 160, 345, 96, -0.2, ['#e2fbff', '#6fe3ff', '#2f8cff']], ['heart', 335, 275, 172, 0.28, ['#ffc4ec', '#ff4fbd', '#d8008c']]],
]
function toy(ctx, kind, x, y, s, rot, colors) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath()
  if (kind === 'heart') { ctx.moveTo(0, s * 0.82); ctx.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.78, -s * 1.12, 0, -s * 0.42); ctx.bezierCurveTo(s * 0.78, -s * 1.12, s * 1.5, -s * 0.1, 0, s * 0.82) }
  else for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, R = i % 2 ? s * 0.56 : s; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R) }
  const g = ctx.createRadialGradient(-s * 0.35, -s * 0.45, s * 0.05, 0, 0, s * 1.15); colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
  ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = s * 0.26; ctx.strokeStyle = g; ctx.stroke(); ctx.fillStyle = g; ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.ellipse(-s * 0.36, -s * 0.42, s * 0.24, s * 0.13, -0.6, 0, 7); ctx.fill(); ctx.restore()
}
// 每叢的花：[第幾種, x, y, 大小]；座標以 512 方格算
const CLUMPS = [
  { flowers: [[0, 250, 215, 0.95], [1, 390, 300, 0.85], [0, 120, 330, 0.8]], leaves: 24 },
  { flowers: [[0, 265, 290, 1.15], [1, 130, 355, 0.8], [1, 395, 365, 0.9]], leaves: 15 },
  { flowers: [[1, 290, 230, 1], [0, 150, 320, 0.95], [2, 400, 330, 0.9]], leaves: 24 },
]

function* paint(id, k) {
  const s = STYLE[id], c = canvas(512, 512), ctx = c.getContext('2d', { willReadFrequently: true }), r = rng(700 + k * 31 + id.length * 7)
  const one = (front) => {
    const n = CLUMPS[k].leaves
    for (let i = 0; i < n; i++) {
      const t = (i + r()) / n, a = -Math.PI * (0.14 + 0.72 * t) + (r() - 0.5) * 0.3, l = s.leafLen * (0.8 + r() * 0.5) * (front ? 0.72 : 1) * (0.5 + 0.5 * Math.sin(-a))
      const sx = 256 + (t - 0.5) * -190 + (r() - 0.5) * 60, sy = 440 - r() * 90 + (front ? 60 : 0)
      leaf(ctx, sx, sy, l, s.leafWid * (0.8 + r() * 0.4), a, s.leaves[Math.floor(r() * s.leaves.length)], 'rgba(230,255,170,.5)')
    }
  }
  if (id !== 'y2k') one(false)
  ctx.getImageData(0, 0, 1, 1); yield
  if (id === 'y2k') for (const t of [...TOYS[k]].reverse()) toy(ctx, ...t)
  else for (const [f, x, y, z] of CLUMPS[k].flowers) { const F = s.flowers[f % s.flowers.length]; flower(ctx, x, y, F.R * z, { ...F, rot: r() * 6, squash: 0.72 + r() * 0.2 }) }
  ctx.getImageData(0, 0, 1, 1); yield
  if (id !== 'y2k') one(true)
  ctx.getImageData(0, 0, 1, 1); yield
  // 四邊淡出，才不會有切邊
  ctx.globalCompositeOperation = 'destination-in'
  let g = ctx.createLinearGradient(0, 0, 512, 0); g.addColorStop(0.03, 'transparent'); g.addColorStop(0.16, '#000'); g.addColorStop(0.84, '#000'); g.addColorStop(0.97, 'transparent'); ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512)
  g = ctx.createLinearGradient(0, 0, 0, 512); g.addColorStop(0.04, 'transparent'); g.addColorStop(0.12, '#000'); ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512)
  ctx.globalCompositeOperation = 'source-over'
  const half = canvas(256, 256); half.getContext('2d').drawImage(c, 0, 0, 256, 256); yield
  return yield* blurCanvas(half, 7.5)
}

export function createForeground() {
  const group = new THREE.Group(), geo = new THREE.PlaneGeometry(1, 1), sets = {}, Z = 4.2
  const jobs = {}
  let current = null, unit = 1, aspect = 1.78
  const cur = new THREE.Vector2()
  function* build(id) {
    const items = []
    for (let k = 0; k < CLUMPS.length; k++) {
      const map = new THREE.CanvasTexture(yield* paint(id, k)); map.colorSpace = THREE.SRGBColorSpace
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }))
      m.renderOrder = 900 + k; m.visible = false; m.userData.empty = id === 'y2k' && !TOYS[k].length; items.push(m)
    }
    for (const m of items) group.add(m)
    sets[id] = { show: 0, items }; return items
  }
  return {
    group,
    prepare(id) { return (jobs[id] ??= job(build(id))) },
    set(id, instant) { this.prepare(id).finish(); current = id; if (instant) for (const k in sets) sets[k].show = k === id ? 1 : 0 },
    resize(camera) { aspect = camera.aspect; unit = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(1, camera.position.z - Z) },
    update(dt, time, ptr) {
      cur.x += (ptr.x - cur.x) * Math.min(1, dt * 3.5); cur.y += (ptr.y - cur.y) * Math.min(1, dt * 3.5)
      const tall = aspect < 0.9, e = aspect / 2
      const spots = tall ? [[-e * 0.85, -0.475, 0.28], [e * 0.1, -0.53, 0.22], [e * 0.95, -0.465, 0.28]] : [[-e + 0.02, -0.43, 0.56], [-e * 0.2, -0.50, 0.42], [e - 0.02, -0.42, 0.58]]
      for (const id in sets) {
        const s = sets[id]; s.show = THREE.MathUtils.clamp(s.show + (id === current ? dt : -dt) / 0.8, 0, 1)
        const k = smooth(0, 1, s.show)
        s.items.forEach((m, i) => {
          const [x, y, size] = spots[i]; m.visible = k > 0.001 && !m.userData.empty; m.material.opacity = k
          m.scale.setScalar(size * unit); m.rotation.z = Math.sin(time * 0.7 + i * 2.1) * 0.035
          m.position.set((x - cur.x * 0.035) * unit, (y - (1 - k) * 0.22 - cur.y * 0.022 + Math.sin(time * 0.9 + i) * 0.004) * unit, Z)
        })
      }
    },
    dispose() { for (const id in sets) for (const m of sets[id].items) { m.material.map.dispose(); m.material.dispose() } geo.dispose() },
  }
}

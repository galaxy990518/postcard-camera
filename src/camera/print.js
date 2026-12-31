// 明信片：藏在機身裡，從頂面出紙口一頓一頓地送出來
import * as THREE from 'three'
import { clamp, smooth } from './geo.js'
import { HY, SLOT } from './body.js'

export const CARD = { w: 1.55, h: 1.1625 }
// 出紙口寬 1.62，直的卡片做窄一點，才不會長得像捲軸
const sizeOf = (a) => { const w = a > 1.25 ? 1.55 : a > 0.9 ? 1.35 : a > 0.65 ? 1.2 : 1; return { w, h: w / a } }
const T = 0.012, BEND = 0.024, STEPS = 9, DURATION = 2.2, STUCK = 0.12 // 送完還卡在縫裡的長度
const LIP = HY - 0.03 // 這個高度以下看不到（在機身裡）

// 有厚度、左右兩邊往前翹一點的紙。材質順序：正面、背面、紙邊
function paper({ w, h }) {
  const N = 32, pos = [], uv = [], index = [], g = new THREE.BufferGeometry()
  const z = (u) => BEND * (u * 2 - 1) ** 2 - BEND / 2
  const strip = (group, point) => {
    const start = index.length, base = pos.length / 3
    for (let i = 0; i <= N; i++) for (let j = 0; j < 2; j++) { const [p, t] = point(i / N, j); pos.push(...p); uv.push(...t) }
    for (let i = 0; i < N; i++) { const a = base + i * 2; index.push(a, a + 2, a + 3, a, a + 3, a + 1) }
    g.addGroup(start, index.length - start, group)
  }
  const at = (u, v, side) => [(u - 0.5) * w, (v - 0.5) * h, z(u) + side * T / 2]
  strip(0, (u, j) => [at(u, j, 1), [u, j]])
  strip(1, (u, j) => [at(1 - u, j, -1), [u, j]])
  strip(2, (u, j) => [at(u, 1, j ? -1 : 1), [u, j]])
  strip(2, (u, j) => [at(u, 0, j ? 1 : -1), [u, j]])
  for (const [u, s] of [[0, 1], [1, -1]]) { const start = index.length, a = pos.length / 3; for (const [v, side] of [[0, -s], [0, s], [1, s], [1, -s]]) { pos.push(...at(u, v, side)); uv.push(0, 0) } index.push(a, a + 1, a + 2, a, a + 2, a + 3); g.addGroup(start, 6, 2) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index)
  return g
}
// 背面：空白明信片（分隔線、地址線、郵票框），不寫字
function backCanvas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const x = c.getContext('2d')
  x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, 1024, 768); x.strokeStyle = '#c9b9a0'; x.lineWidth = 5
  const line = (a, b, d, e) => { x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke() }
  line(512, 120, 512, 660); for (const y of [420, 510, 600]) line(580, y, 950, y)
  x.setLineDash([16, 12]); x.strokeRect(800, 80, 150, 180)
  return c
}

export function createPrinter(renderer, inner) {
  if (renderer) renderer.localClippingEnabled = true
  const aniso = renderer?.capabilities.getMaxAnisotropy() ?? 8
  const tex = (c) => { const t = c ? new THREE.CanvasTexture(c) : new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t }
  const front = tex(), back = tex(typeof document === 'undefined' ? null : backCanvas())
  // 不受光、不做 tone mapping，照片顏色才和存出來的圖一樣
  const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6)
  const mat = (o) => new THREE.MeshBasicMaterial({ toneMapped: false, clippingPlanes: [clip], ...o })
  const mats = [mat({ map: front }), mat({ map: back }), mat({ color: '#e6ddcc' })]
  const card = new THREE.Group(), mesh = new THREE.Mesh(paper(CARD), mats)
  let now = CARD
  const fit = (c) => { const next = sizeOf(c.width / c.height); if (Math.abs(next.h - now.h) < 1e-4 && next.w === now.w) return; now = next; mesh.geometry.dispose(); mesh.geometry = paper(now) }
  mesh.castShadow = true; card.add(mesh); card.visible = false; inner.add(card)
  // 還在機身裡才裁掉下半部；總管把卡片搬到場景之後就整張都看得到
  mesh.onBeforeRender = () => { if (card.parent === inner) clip.set(new THREE.Vector3(0, 1, 0), -LIP).applyMatrix4(inner.matrixWorld); else clip.constant = 1e6 }

  let t = -1, after = 0, done = null, size = ''
  const settle = () => { done?.(); done = null }
  // 以出紙口為支點擺放；out 是已經送出的長度
  function place(out, sway) {
    const reach = out - now.h / 2
    card.position.set(SLOT.x - Math.sin(sway) * reach, LIP + Math.cos(sway) * reach, 0); card.rotation.set(0, 0, sway)
  }
  function refresh() {
    const c = front.image; if (!c) return
    if (size !== `${c.width}x${c.height}`) { front.dispose(); size = `${c.width}x${c.height}` }
    front.needsUpdate = true
  }
  function reset() {
    settle(); t = -1; after = 0
    inner.add(card); card.visible = false; card.scale.setScalar(1); card.quaternion.identity(); place(0, 0)
    inner.position.x = inner.position.y = 0
  }
  return {
    card, refresh, reset,
    get size() { return now },
    print(canvas) {
      fit(canvas); reset(); front.image = canvas; refresh(); card.visible = true; t = 0
      return new Promise((resolve) => { done = resolve })
    },
    update(dt) {
      if (t < 0) return
      const full = now.h - STUCK + (HY - LIP)
      let shake = 0
      if (t < DURATION) {
        t = Math.min(DURATION, t + dt)
        const s = t / DURATION * STEPS, i = Math.min(STEPS - 1, Math.floor(s)), f = s - i, push = smooth(0, 0.62, f) // 推一下、停一下
        shake = f < 0.62 && t < DURATION ? Math.sin(f / 0.62 * Math.PI) : 0
        if (card.parent === inner) place(full * (i + push) / STEPS, 0.006 * shake * (i % 2 ? 1 : -1))
        if (t >= DURATION) settle()
      } else {
        after += dt
        if (card.parent === inner) place(full, (0.012 + 0.035 * Math.exp(-after * 1.8)) * Math.sin(after * 5.2) * clamp(after * 4))
      }
      inner.position.x = 0.006 * shake * Math.sin(t * 190); inner.position.y = 0.005 * shake * Math.sin(t * 147 + 1)
    },
    dispose() { settle(); card.removeFromParent(); mesh.geometry.dispose(); mats.forEach((m) => m.dispose()); front.dispose(); back.dispose() },
  }
}

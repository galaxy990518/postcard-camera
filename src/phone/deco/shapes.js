import * as THREE from 'three'

const tau = Math.PI * 2
const circle = (n, radius = () => 1) => Array.from({ length: n }, (_, i) => {
  const a = tau * i / n + Math.PI / 2, r = radius(a, i)
  return [Math.cos(a) * r, Math.sin(a) * r]
})

// 銀底座、腰面、冠面、桌面各自有獨立法線。桌面下的三角形用來模擬背面的鏡箔。
function stones(shape) {
  const pos = [], tags = []
  function tri(a, b, c, band, angle, zone) {
    pos.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) tags.push(band, angle, zone)
  }
  function cut(outline, height, zone = 0) {
    const n = outline.length
    const cx = outline.reduce((sum, pt) => sum + pt[0], 0) / n
    const cy = outline.reduce((sum, pt) => sum + pt[1], 0) / n
    const loop = (s, z) => outline.map(([x, y]) => [cx + s * (x - cx), cy + s * (y - cy), z * height])
    const low = loop(.99, -.07), edge = loop(1, .19), seat = loop(.93, .29)
    const middle = loop(shape === 'star' ? .67 : .76, .75)
    const top = loop(shape === 'star' ? .32 : .48, 1)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = i * tau / n
      tri(low[i], low[j], edge[j], 0, a, zone)
      tri(low[i], edge[j], edge[i], 0, a, zone)
      tri(edge[i], edge[j], seat[j], 0, a, zone)
      tri(edge[i], seat[j], seat[i], 0, a, zone)
      tri(seat[i], seat[j], middle[i], 1, a, zone)
      tri(seat[j], middle[j], middle[i], 1, a, zone)
      tri(middle[i], middle[j], top[j], 2, a, zone)
      tri(middle[i], top[j], top[i], 3, a, zone)
      tri(top[i], top[j], [cx, cy, height], 4, a, zone)
    }
  }
  if (shape === 'round') cut(circle(16), .53)
  if (shape === 'star') cut(circle(10, (a, i) => i % 2 ? .52 : 1), .43)
  if (shape === 'heart') {
    const outline = Array.from({ length: 26 }, (_, i) => {
      const a = -tau * i / 26
      return [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2) / 16]
    })
    cut(outline, .4)
  }
  if (shape === 'butterfly') {
    // 兩對不同切型的翅膀，腹部是一顆細長的銀鑽。
    for (const side of [-1, 1]) {
      const mirror = points => side > 0 ? points : points.map(([x, y]) => [-x, y]).reverse()
      cut(mirror([[.075,.025],[.22,.41],[.65,.72],[.86,.76],[.98,.65],[.9,.28],[.67,.04],[.39,-.04]]).reverse(), .26)
      cut(mirror([[.075,-.045],[.43,-.05],[.67,-.18],[.69,-.44],[.55,-.62],[.33,-.64],[.19,-.47],[.1,-.26]]).reverse(), .22, 1)
    }
    cut(circle(8).map(([x, y]) => [x * .091, y * .44]), .28, 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('facet', new THREE.Float32BufferAttribute(tags, 3))
  g.computeVertexNormals()
  return g
}

// 旋成一面圓鼓的樹脂皮，沿外緣收成一圈翻邊。花瓣的曲線也跟著鼓起。
function dome(shape) {
  const stud = shape === 'stud', blossom = shape === 'flower'
  const n = stud ? 20 : 40
  const outline = circle(n, a => blossom ? .87 + .13 * Math.sin(5 * a) : 1)
  const profile = stud
    ? [[1,-.06],[1,.1],[.95,.27],[.8,.46],[.5,.62]]
    : [[1,-.06],[1,.055],[.96,.125],[.83,.19],[.52,.248]]
  const pos = [0, 0, stud ? .7 : .275], uv = [.5,.5], index = []
  for (const [s, z] of profile.reverse()) {
    const base = pos.length / 3
    outline.forEach(([x, y], i) => {
      pos.push(x * s, y * s * (shape === 'bolt' ? .73 : 1), z)
      uv.push(.5 + x * s * .5, .5 + y * s * .5)
      const a = base + i, b = base + (i + 1) % n
      if (base === 1) index.push(0, a, b)
      else index.push(a - n, a, b, a - n, b, b - n)
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function geometry(shape) {
  return ['stud','planet','bolt','flower'].includes(shape) ? dome(shape) : stones(shape)
}

import * as THREE from 'three'

function outline(name) {
  const shape = new THREE.Shape()
  if (name === 'heart') {
    shape.moveTo(0, -1)
    shape.bezierCurveTo(-0.3, -0.68, -1.02, -0.14, -1, 0.45)
    shape.bezierCurveTo(-0.98, 1.12, -0.34, 1.17, 0, 0.64)
    shape.bezierCurveTo(0.34, 1.17, 0.98, 1.12, 1, 0.45)
    shape.bezierCurveTo(1.02, -0.14, 0.3, -0.68, 0, -1)
  } else if (name === 'butterfly') {
    shape.moveTo(0, 0.62)
    shape.bezierCurveTo(-0.97, 1.58, -1.33, 0.66, -0.7, -0.07)
    shape.bezierCurveTo(-1.14, -0.71, -0.6, -1.48, 0, -0.62)
    shape.bezierCurveTo(0.6, -1.48, 1.14, -0.71, 0.7, -0.07)
    shape.bezierCurveTo(1.33, 0.66, 0.97, 1.58, 0, 0.62)
  } else {
    const star = name === 'star', n = star ? 5 : 6
    shape.moveTo(0, 1)
    for (let i = 0; i < n; i++) {
      const a = i * 2 * Math.PI / n, b = a + Math.PI / n, c = b + Math.PI / n
      if (star) {
        shape.lineTo(0.65 * Math.sin(b), 0.65 * Math.cos(b))
        shape.lineTo(Math.sin(c), Math.cos(c))
      } else {
        const x = Math.sin(b), y = Math.cos(b)
        shape.quadraticCurveTo(0.4 * Math.cos(a) + Math.sin(a), Math.cos(a) - 0.4 * Math.sin(a), 0.67 * x, 0.67 * y)
        shape.quadraticCurveTo(-0.4 * Math.cos(c) + Math.sin(c), Math.cos(c) + 0.4 * Math.sin(c), Math.sin(c), Math.cos(c))
      }
    }
  }
  return shape
}

// 鍵面和銀色包邊一起隨方向盤傾斜，確定鍵另有行程。保留原本的圓盤供射線判定。
export function createPad(top, chrome, id) {
  const original = top.geometry, shapes = new Map()
  const rim = new THREE.Mesh(original, chrome)
  rim.scale.set(1.06, 1.06, 1)
  rim.position.z = -0.009
  rim.raycast = () => {}
  const [w, h, z] = { a: [0.302, 0.256, 0.065], b: [0.299, 0.239, 0.062], c: [0.307, 0.212, 0.085] }[id]
  top.userData.hitGeometry = original
  function set(name) {
    if (name === 'round') {
      top.geometry = original
      rim.removeFromParent()
      return
    }
    if (!shapes.has(name)) {
      const shape = outline(name)
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: 0.14, bevelThickness: 0.058, bevelSize: 0.045, bevelSegments: 3, curveSegments: 10,
      })
      g.scale(w, h, 0.24).translate(0, 0, z - 0.198 * 0.24)
      // 鍵面中央略鼓，讓棚燈沿著弧面移動。乙下層另有銀盤，邊緣只能下降一點。
      const { position, normal } = g.attributes
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i) / w, y = position.getY(i) / h
        position.setZ(i, position.getZ(i) - (x*x + y*y) * (id === 'b' ? 0.004 : 0.012))
        if (normal.getZ(i) > 0.99) normal.setXYZ(i, x * 0.32, y * 0.42, 1)
      }
      g.normalizeNormals()
      shapes.set(name, g)
    }
    rim.geometry = top.geometry = shapes.get(name)
    if (!rim.parent) top.add(rim)
  }
  return {
    set,
    dispose() {
      set('round')
      for (const geo of shapes.values()) geo.dispose()
    },
  }
}

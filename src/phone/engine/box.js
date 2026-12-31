// ?box：不載入正式模型，單獨測試引擎和射線。
import * as THREE from 'three'

export function createModel({ id }) {
  const group = new THREE.Group(), lid = new THREE.Group(), lights = new THREE.Group()
  const color = { a: '#169de9', b: '#00c7b9', c: '#ff278a' }[id]
  const box = (parent, part, x, y, z, w, h, d, color) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color }))
    mesh.position.set(x, y, z)
    mesh.userData.part = part
    parent.add(mesh)
    return mesh
  }
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(32, 32), new THREE.MeshBasicMaterial({ color: '#dce3f2' }))
  backdrop.position.z = -6
  const light = new THREE.DirectionalLight(0xffffff, 2)
  light.position.set(3, 6, 5)
  lights.add(light, new THREE.HemisphereLight(0xffffff, 0xaaaaee, 1.5))
  group.add(lid)
  lid.position.y = 1.5
  box(group, 'base', 0, 0, -0.22, 1.8, 3, 0.32, '#aaaaee')
  box(lid, 'lid', 0, -1.5, 0.2, 1.8, 3, 0.32, color)
  const screen = (mesh) => ({ mesh, material: mesh.material })
  const screens = {
    main: screen(box(lid, 'screen', 0, -1.5, 0.04, 1.4, 1.8, 0.02, '#fff')),
    outer: screen(box(lid, 'lid', 0, -1.1, 0.36, 0.76, 0.5, 0.02, '#fff')),
  }
  screens.main.mesh.rotation.x = Math.PI
  const keys = {}
  const key = (id, x, y, w = 0.4, h = 0.19) => box(group, 'key:' + id, x, y, -0.04, w, h, 0.08, '#ffffff')
  const nav = key('nav', 0, 0.9, 0.5, 0.6)
  for (const [name, tilt] of Object.entries({ up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] })) keys[name] = { object: nav, travel: 0.02, tilt }
  keys.ok = { object: key('ok', 0, 0.9, 0.18, 0.18), travel: 0.03 }
  keys.ok.object.position.z = -0.02
  for (const [i, name] of [...'123456789*0#', 'softL', 'softR', 'call', 'end'].entries()) {
    const object = i < 12 ? key(name, (i % 3 - 1) * 0.53, 0.32 - Math.floor(i / 3) * 0.43) : key(name, i % 2 ? 0.58 : -0.58, i < 14 ? 1.1 : 0.7)
    keys[name] = { object, travel: 0.04 }
  }
  return {
    group, lid, lights, backdrop, keys, screens,
    hook: { parent: group, position: new THREE.Vector3(0.94, 1.2, -0.18) },
    button: { object: box(group, 'button', 0.94, 0, -0.2, 0.1, 0.4, 0.2, color), axis: new THREE.Vector3(-1, 0, 0), travel: 0.05 },
    antenna: { object: box(group, 'antenna', -0.77, 1.5, -0.2, 0.2, 1.1, 0.2, color), travel: 0.5 },
    pose(k) {
      group.scale.setScalar(0.93 - 0.32 * k)
      group.position.y = -0.27 - 0.6 * k
      lid.rotation.x = -2.8 * k
    },
    surface: () => null,
    dispose() {
      for (const root of [group, backdrop]) root.traverse(o => { o.geometry?.dispose(); o.material?.dispose() })
    },
  }
}

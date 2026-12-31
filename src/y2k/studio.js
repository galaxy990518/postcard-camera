// Y2K 主題的攝影棚（背景分頁維護），手機先用，之後相機共用：像拍商品，左上一個大柔光箱、右後一條細長邊光、下方粉紫反光，沒打到的地方真的暗。
//   const studio = createPhoneStudio({ renderer })     reach：影子涵蓋離原點多遠，越小影子越細；手機 2.6，相機比較寬，約 3.6
//   studio.env      反射環境，給每個材質的 envMap（envMapIntensity 請用 1 左右，暗部已經調好，不用再壓）
//   studio.lights   主光（有影子）和邊光。加在主體的 group 裡就好，它會自己維持在世界方向，不跟著主體轉
//   studio.setTheme(id)／setQuality(q)／dispose()     env 永遠是同一張貼圖，換主題不用重新指定
// createContacts([{ x, y, w, h, r, z, soft, a }])  零件底下的接觸陰影，一次畫完；放在零件貼著的那個平面上，朝 +Z
// createGround()  手機在地面上的柔和影子，由測試頁或首頁放
import * as THREE from 'three'

// 天、遠處、地面反光、暗板
const TINT = {
  y2k: ['#b4c0ff', '#6a48f0', '#ff5fb8', '#2c0f8c'], orchard: ['#fff0d0', '#a8702c', '#ff9a2e', '#1c0d02'],
  island: ['#e2fbff', '#3f8c9c', '#22c4bc', '#021a20'], sunset: ['#ffe4f4', '#8c3f86', '#ff5a8e', '#1c0424'],
}
// 角度都是度。x：0 是觀眾那邊，正的往觀眾右手邊；y：仰角
const FRAG = /* glsl */`
  varying vec3 d; uniform vec3 uSky, uFar, uFloor, uDark;
  float box( vec2 p, vec4 b, float s ){ vec2 a = smoothstep( b.xz - s, b.xz + s, p ) * ( 1. - smoothstep( b.yw - s, b.yw + s, p ) ); return a.x * a.y; }
  void main(){
    vec3 n = normalize( d ); vec2 p = degrees( vec2( atan( n.x, n.z ), asin( clamp( n.y, -1., 1. ) ) ) );
    vec3 c = mix( uFar * .34, uSky * .60, smoothstep( 4., 84., p.y ) );
    c = mix( c, uDark, smoothstep( 24., -8., p.y ) * .8 );                       // 燈和地面之間暗下去，亮面才有層次
    c = mix( c, uFloor * .72, smoothstep( -16., -56., p.y ) );
    c = mix( c, uFar * .5, smoothstep( -58., -88., p.y ) );
    c = mix( c, uDark, .86 * max( box( p, vec4( 34., 98., -34., 74. ), 9. ), box( p, vec4( -134., -88., -40., 66. ), 9. ) ) ); // 兩片黑板夾住主體
    // 大柔光箱：下緣斜的，裡面由上往下漸漸變暗，像真的燈箱
    vec2 q = p; q.y -= ( p.x + 46. ) * .16; float key = box( q, vec4( -80., -26., 12., 64. ), 1.6 );
    c = mix( c, mix( vec3( .86, .80, 1. ), vec3( 1., .985, .97 ), smoothstep( 10., 34., q.y ) ) * mix( 1.6, 8.2, smoothstep( 12., 54., q.y ) ) * ( .72 + .28 * smoothstep( -76., -30., p.x ) ), key );
    // 斜的長條燈：放在主體正面剛好會反射到的角度，大面上才有一道會滑動的光。左邊俐落、右邊慢慢淡掉
    float sx = p.x + 50. - ( p.y + 12. ) * .30, sy = smoothstep( -46., -30., p.y ) * smoothstep( 9., 2., p.y );
    c += vec3( 1., .97, 1. ) * 5. * sy * smoothstep( -5.6, -4.4, sx ) * pow( 1. - smoothstep( -4.4, 9., sx ), 1.6 );
    c += vec3( 1., .97, 1. ) * 3.6 * sy * smoothstep( -9.6, -8.8, sx ) * ( 1. - smoothstep( -7.8, -7., sx ) );
    c += vec3( .93, .97, 1. ) * 13. * box( p, vec4( 116., 123., -34., 68. ), 1.2 );  // 右後細長邊光
    c += vec3( 1., .82, .95 ) * 3.2 * box( p, vec4( -160., -150., -24., 58. ), 2. );   // 左後淡淡一條，輪廓不會糊進背景
    c += vec3( 1. ) * 2.6 * box( p, vec4( 20., 25., -10., 50. ), 1.4 );               // 正面右側的細反射
    c += uFloor * 1.5 * box( p, vec4( -46., 30., -62., -36. ), 9. );                  // 下方粉紫反光板
    gl_FragColor = vec4( c, 1. );
  }`

export function createPhoneStudio({ renderer, theme = 'y2k', reach = 2.6 }) {
  const u = { uSky: { value: new THREE.Color() }, uFar: { value: new THREE.Color() }, uFloor: { value: new THREE.Color() }, uDark: { value: new THREE.Color() } }
  let id = null, target = null
  function bake() {
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), mat = new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: FRAG }), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat)
    const cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false })
    s.add(ball); new THREE.CubeCamera(0.1, 50, cube).update(renderer, s)
    target = pm.fromCubemap(cube.texture, target) // 第二次起畫進同一張：材質手上的貼圖不變，只換內容
    for (const o of [cube, ball.geometry, mat, pm]) o.dispose()
  }
  const lights = new THREE.Group(); lights.name = 'phoneLights'; lights.userData.still = true
  const key = new THREE.DirectionalLight('#fffaf6', 0.95), rim = new THREE.DirectionalLight('#d8f0ff', 1.1), fill = new THREE.HemisphereLight('#e6e4ff', '#ff86cc', 0.08)
  key.position.set(-3.4, 5.2, 6.2); rim.position.set(5.4, 2.6, -3.6); key.castShadow = true
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 3; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.01; key.shadow.intensity = 0.95
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 2, far: 16 })
  lights.add(key, key.target, rim, rim.target, fill)
  // 不管加在哪裡都當作直接放在場景：手機怎麼轉，燈都不動
  const still = new THREE.Matrix4(); lights.updateMatrixWorld = function () { this.matrixWorld.copy(still); for (const c of this.children) { c.updateMatrix(); c.matrixWorld.copy(c.matrix) } }; lights.updateWorldMatrix = lights.updateMatrixWorld

  const api = {
    lights, get env() { return target.texture },
    setTheme(next) { if (next === id) return; id = next; (TINT[id] ?? TINT.y2k).forEach((c, i) => u[['uSky', 'uFar', 'uFloor', 'uDark'][i]].value.set(c)); bake() },
    setQuality(q) { const s = { high: 2048, mid: 1024, low: 512 }[q]; if (!s || key.shadow.mapSize.x === s) return; key.shadow.mapSize.set(s, s); key.shadow.map?.dispose(); key.shadow.map = null },
    dispose() { target.dispose(); key.dispose(); rim.dispose(); fill.dispose() },
  }
  api.setTheme(theme)
  return api
}

// 圓角矩形外面一圈越遠越淡的影子。w、h、r 是零件的大小和圓角，soft 是暈開多遠，a 是深淺（0～1）
const SHADE = { transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }
export function createContacts(list, color = '#1c0548') {
  const pos = [], at = [], box = [], look = [], index = []
  list.forEach(({ x = 0, y = 0, z = 0, w = 0.2, h = w, r = Math.min(w, h) / 2, soft = 0.06, a = 0.6 }, i) => {
    const X = w / 2 + soft, Y = h / 2 + soft
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + sx * X, y + sy * Y, z); at.push(sx * X, sy * Y); box.push(w / 2, h / 2, Math.min(r, w / 2, h / 2)); look.push(soft, a) }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  })
  const g = new THREE.BufferGeometry(); g.setIndex(index); for (const [n, d, k] of [['position', pos, 3], ['aAt', at, 2], ['aBox', box, 3], ['aLook', look, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(d, k))
  const m = new THREE.ShaderMaterial({ ...SHADE, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'attribute vec2 aAt, aLook; attribute vec3 aBox; varying vec2 vAt, vLook; varying vec3 vBox; void main(){ vAt = aAt; vLook = aLook; vBox = aBox; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: `varying vec2 vAt, vLook; varying vec3 vBox; uniform vec3 c; void main(){ vec2 q = abs( vAt ) - vBox.xy + vBox.z; float d = length( max( q, 0. ) ) + min( max( q.x, q.y ), 0. ) - vBox.z, k = 1. - clamp( d / vLook.x, 0., 1. ); gl_FragColor = vec4( c, vLook.y * k * k ); #include <colorspace_fragment>
}`.replace('; #include', ';\n#include') })
  const o = new THREE.Mesh(g, m); o.name = ''; o.raycast = () => {}; return o
}

export function createGround() {
  const g = new THREE.PlaneGeometry(9, 6).rotateX(-Math.PI / 2), u = { uBox: { value: new THREE.Vector4(1, 0.45, 0.3, 1) }, uTurn: { value: 0 } }
  const m = new THREE.ShaderMaterial({ ...SHADE, polygonOffset: false, uniforms: u, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: `varying vec2 p; uniform vec4 uBox; uniform float uTurn; void main(){ float c = cos( uTurn ), s = sin( uTurn ); vec2 q = mat2( c, s, -s, c ) * p, e = abs( q ) - uBox.xy + .2; float d = length( max( e, 0. ) ) + min( max( e.x, e.y ), 0. ) - .2;
      float core = exp( -pow( max( d + .12, 0. ) / uBox.z, 2. ) ), wide = exp( -pow( max( d + .2, 0. ) / ( uBox.z * 3.6 ), 2. ) ); gl_FragColor = vec4( .22, .05, .52, ( core * .34 + wide * .30 ) * uBox.w ); }` })
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -5; mesh.raycast = () => {}
  // w、d：手機底部的寬和厚；gap：離地多高，越高越淡越散；turn：手機左右轉的角度
  return { mesh, set({ y = -1.95, w = 2, d = 0.95, gap = 0.1, turn = 0 }) { mesh.position.y = y; u.uBox.value.set(w / 2, d / 2, 0.2 + gap * 1.5, 1 / (1 + gap * 1.6)); u.uTurn.value = turn }, dispose() { g.dispose(); m.dispose() } }
}

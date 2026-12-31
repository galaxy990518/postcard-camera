// 鏡頭：三層金屬環、黑色內筒（真的往機身裡凹）、三片鏡片和光圈
import * as THREE from 'three'
import { lathe, straightKnurl, move, merge, make, gridIndex, lerp, clamp, cut } from './geo.js'

export const EXTEND = 0.45 // 鏡頭筒最多伸出多少
// 刻度：正面一圈短線、側面一圈短線，轉動時一眼看得出來
function ticks(n, w, len, every, at, major) {
  const list = []
  for (let i = 0; i < n; i++) if ((i % every === 0) === major) list.push(at(new THREE.BoxGeometry(len * (major ? 1.5 : 1), w * (major ? 2 : 1), 0.006)).rotateZ(i / n * Math.PI * 2))
  return merge(list)
}
const onFace = (r, z) => (g) => move(g, r, 0, z), onSide = (r, z) => (g) => move(g.rotateY(Math.PI / 2), r, 0, z)
const S = 104, o = { uRep: 6, vScale: 5, steps: 3 }, p = { steps: 3 }
// 每一段是一個會動的群組，原點在鏡頭軸心
export const LENS_PARTS = {
  // 最外圈：原地轉
  base(add) {
    add('polish', lathe([[0.9, 0.49], [0.972, 0.49, 0.008, 0.5], [0.972, 0.552, 0.008], [0.945, 0.552]], S, p))
    add('knurl', straightKnurl(0.972, 0.55, 0.65, 120, 0.024))
    add('polish', lathe([[0.945, 0.648], [0.972, 0.648, 0.006], [0.972, 0.678, 0.014], [0.945, 0.69, 0.004]], S, p))
    add('metal', lathe([[0.95, 0.688], [0.912, 0.688, 0, 0.9], [0.904, 0.67, 0, 0.25], [0.904, 0.6, 0, 0.05]], S, o))
    add('mark', move(lathe([[0.017, -0.004], [0.017, 0.004, 0.004], [0.001, 0.007]], 16), 0.931, 0, 0.688).rotateZ(2.2))
  },
  // 第二層：伸出一半。後面留長長一截，伸出來才不會斷開
  mid(add) {
    add('metal', lathe([[0.9, 0.4, 0, 0.6], [0.9, 0.69, 0.002, 0.95], [0.9, 0.824]], S, o))
    add('polish', lathe([[0.9, 0.822], [0.9, 0.842, 0.016], [0.878, 0.842, 0.004]], S, p))
    add('metal', lathe([[0.88, 0.842], [0.858, 0.842, 0, 0.9], [0.85, 0.826, 0, 0.25], [0.85, 0.75, 0, 0.05]], S, o))
    add('ink', ticks(60, 0.007, 0.045, 5, onSide(0.9, 0.775), false))
    add('ink', ticks(60, 0.007, 0.06, 5, onSide(0.9, 0.768), true))
  },
  // 第三層：伸出全長
  tip(add) {
    add('metal', lathe([[0.844, 0.54, 0, 0.6], [0.844, 0.86, 0.002, 0.95], [0.844, 0.975]], S, o))
    add('polish', lathe([[0.844, 0.973], [0.844, 0.998, 0.02], [0.815, 0.998, 0.004]], S, p))
    add('metal', lathe([[0.818, 0.998], [0.768, 0.998, 0.003], [0.764, 0.984, 0.003, 0.5], [0.754, 0.984, 0.003, 0.5], [0.75, 0.998, 0.003], [0.722, 0.998]], S, o))
    add('polish', lathe([[0.724, 0.998], [0.708, 0.998, 0.012], [0.682, 0.955, 0.006], [0.682, 0.9, 0, 0.6]], S, p))
    add('ink', ticks(48, 0.008, 0.024, 6, onFace(0.794, 0.997), false))
    add('mark', ticks(48, 0.01, 0.024, 6, onFace(0.794, 0.997), true))
  },
  // 內筒：跟著伸縮但不轉
  core(add) {
    add('black', lathe([[0.686, 0.94], [0.672, 0.93, 0.01], [0.662, 0.83, 0.008], [0.612, 0.815, 0.012], [0.604, 0.7, 0.008], [0.56, 0.685, 0.012], [0.552, 0.6, 0.008], [0.522, 0.59, 0.01], [0.516, 0.5, 0, 0.8]], 72, { steps: 2 }))
    add('black', lathe([[0.516, 0.52], [0.47, 0.42, 0.004, 0.9], [0.468, 0.38, 0, 0.8], [0.42, 0.37, 0.008, 0.7], [0.412, 0.2, 0, 0.5], [0.35, 0.185, 0.008, 0.6], [0.342, 0.02, 0, 0.35], [0.27, 0.005, 0.008, 0.5], [0.262, -0.09, 0, 0.3], [0.24, -0.095, 0.004, 0.45], [0.15, -0.13, 0.004, 0.5], [0.146, -0.3, 0, 0.1], [0.001, -0.3, 0, 0.1]], 56, { steps: 2 }))
  },
}

// 光圈：八片彎月形葉片，各自繞邊上的軸往中心擺。一端低一端高，才能一片疊一片
export function buildIris(mat) {
  const N = 8, RI = 0.268, pivot = 0.356, pos = [], uv = [], nA = 22, nR = 5
  for (let i = 0; i <= nA; i++) {
    const s = i / nA, a = lerp(-0.25, 2.3, s), end = Math.sqrt(Math.max(0, 1 - Math.max(0, (s - 0.82) / 0.18) ** 2)), wide = lerp(0.17, 0.13, s) * (0.12 + 0.88 * end)
    for (let j = 0; j <= nR; j++) { const t = j / nR, r = RI + wide * t; pos.push(Math.cos(a) * r - pivot, Math.sin(a) * r, 0.004 + s * 0.03 - 0.006 * (1 - clamp(t * 4)) - 0.01 * t); uv.push(s, t) }
  }
  const g = make(pos, null, uv, gridIndex(nR + 1, nA + 1)); if (g.attributes.normal.getZ(20) < 0) { const x = g.index.array; for (let t = 0; t < x.length; t += 3) { const q = x[t]; x[t] = x[t + 1]; x[t + 1] = q } g.computeVertexNormals() }
  const mesh = new THREE.InstancedMesh(g, mat, N), M = new THREE.Matrix4(), Q = new THREE.Matrix4(); mesh.position.z = 0.075; mesh.frustumCulled = false
  // k：0 全開，1 收到最小
  const set = (k) => { for (let i = 0; i < N; i++) { M.makeRotationZ(i / N * Math.PI * 2).multiply(Q.makeTranslation(pivot, 0, 0)).multiply(Q.makeRotationZ(k * 0.86)); mesh.setMatrixAt(i, M) } mesh.instanceMatrix.needsUpdate = true }
  set(0.3)
  return { mesh, set, dispose() { g.dispose(); mesh.dispose() } }
}

const VERT = /* glsl */`
  varying vec2 vP; varying vec3 vE; varying vec3 vN; uniform float uR;
  void main(){ vP = position.xy / uR; vN = normal; vE = ( inverse( modelViewMatrix ) * vec4( 0., 0., 0., 1. ) ).xyz - position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`
// 鍍膜反光：每片鏡片各有自己的亮塊，角度一變就用不同速度移動，看起來才有前後
const FRAG = /* glsl */`
  varying vec2 vP; varying vec3 vE; varying vec3 vN;
  uniform vec3 uA, uB; uniform vec4 uSectA, uSectB; uniform vec2 uBand; uniform float uPar, uRim, uGain;
  float band( float x, float a, float b, float s ){ return smoothstep( a - s, a + s, x ) * ( 1. - smoothstep( b - s, b + s, x ) ); }
  float sector( vec2 p, vec4 s, float soft ){ // s: 角度中心、半寬、內半徑、外半徑
    float r = length( p ), a = atan( p.y, p.x ) - s.x; a = abs( mod( a + 3.14159, 6.28318 ) - 3.14159 );
    return ( 1. - smoothstep( s.y * ( 1. - soft ), s.y, a ) ) * band( r, s.z, s.w, .015 + soft * .16 );
  }
  void main(){
    vec3 V = normalize( vE ); vec2 tilt = V.xy / max( V.z, .25 ); vec2 p = vP + tilt * uPar; float r = length( vP );
    float fres = pow( 1. - clamp( dot( normalize( vN ), V ), 0., 1. ), 3. );
    float a = sector( p, uSectA, .5 ), b = sector( p, uSectB, .85 );
    vec3 c = uA * a * ( .45 + .75 * smoothstep( uSectA.z, uSectA.w, length( p ) ) ) + uB * b;
    c += mix( uA, uB, .5 + .5 * p.y ) * ( band( r, uBand.x, uBand.y, .04 ) * uRim + fres * .35 );
    c *= 1. - smoothstep( .97, 1., r );
    gl_FragColor = vec4( c * uGain, 1. );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
export const COATS = {
  orchard: ['#1470ff', '#4a10e6', '#0fa8ff'], y2k: ['#ff3f9e', '#ffa6d6', '#63e6ff'], island: ['#12b8ff', '#1f5bff', '#ff4fc4'], sunset: ['#c034ff', '#ff2f9e', '#3a6bff'],
}
export function buildGlass(glassMat) {
  const group = new THREE.Group()
  const layers = []
  // 鏡片是球面的一塊：R 半徑、sag 鼓起高度（負的是凹）
  const cap = (R, z, sag) => { const Rs = (R * R + sag * sag) / (2 * Math.abs(sag)), s = Math.sign(sag); return disc(R, (r) => z + s * (Math.sqrt(Rs * Rs - r * r) - (Rs - Math.abs(sag)))) }
  function layer(R, z, sag, order, u) {
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uR: { value: R }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uSectA: { value: new THREE.Vector4(...u.a) }, uSectB: { value: new THREE.Vector4(...u.b) }, uBand: { value: new THREE.Vector2(...u.band) }, uPar: { value: u.par }, uRim: { value: u.rim }, uGain: { value: u.gain } } })
    const mesh = new THREE.Mesh(cap(R, z, sag), mat); mesh.renderOrder = order; group.add(mesh); layers.push({ mat, k: u.k })
  }
  layer(0.3, -0.06, 0.05, 1, { a: [2.3, 0.7, 0.2, 0.62], b: [-0.6, 1.3, 0.1, 0.9], band: [0.88, 0.95], par: -0.3, rim: 0.5, gain: 0.9, k: [2, 0] })
  layer(0.42, 0.22, -0.07, 2, { a: [-0.5, 0.75, 0.62, 0.86], b: [-1.0, 1.5, 0.35, 0.9], band: [0.9, 0.96], par: 0.16, rim: 0.35, gain: 0.75, k: [1, 1] })
  layer(0.517, 0.5, 0.085, 3, { a: [2.1, 0.55, 0.36, 0.84], b: [-0.75, 1.15, 0.5, 0.97], band: [0.9, 0.965], par: -0.22, rim: 0.3, gain: 1, k: [0, 1] })
  const front = new THREE.Mesh(cap(0.517, 0.503, 0.085), glassMat); front.renderOrder = 4; group.add(front)
  const meshes = group.children.slice(), radii = [[0.3, -0.06, 0.05], [0.42, 0.22, -0.07], [0.517, 0.5, 0.085], [0.517, 0.503, 0.085]]
  const rebuild = () => meshes.forEach((o, i) => { o.geometry.dispose(); o.geometry = cap(...radii[i]) })
  return { group, rebuild, setTheme(id) { const c = COATS[id]; layers.forEach(({ mat, k }) => { mat.uniforms.uA.value.set(c[k[0]]); mat.uniforms.uB.value.set(c[k[1]]) }) }, dispose() { group.traverse((o) => o.geometry?.dispose()); layers.forEach((l) => l.mat.dispose()) } }
}
function disc(R, f) {
  const g = new THREE.RingGeometry(0.0001, R, cut(56), cut(9)), p = g.attributes.position
  const n = g.attributes.normal, e = 1e-3, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), s = (f(Math.min(R, r + e)) - f(Math.max(0, r - e))) / (Math.min(R, r + e) - Math.max(0, r - e))
    p.setZ(i, f(r)); v.set(-s * x / (r || 1), -s * y / (r || 1), 1).normalize(); n.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}

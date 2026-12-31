// 積雲：在密度場裡做一次光線步進，烤成貼圖。只在載入（或繪圖環境重建）時算，之後每一格只是讀貼圖
// 輸出：R 受光、G 天光（都乘過覆蓋率）、A 覆蓋率。貼圖左右可相接，座標 x 0～2、y 0～1
import * as THREE from 'three'
import { rng, quad, QUAD_VERT, compile, drained } from './util.js'

// 可重複的 3D 圓泡雜訊：R 大泡（4 格）、G 小泡（8 格），越靠近泡心越亮
function* bubbles(S) {
  const out = new Uint8Array(S * S * S * 2)
  for (const [ch, n] of [[0, 4], [1, 8]]) {
    const r = rng(31 + ch), pts = Float32Array.from({ length: n * n * n * 3 }, () => r())
    for (let z = 0, i = ch; z < S; z++, yield) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, i += 2) {
      const X = (x / S) * n, Y = (y / S) * n, Z = (z / S) * n, cx = Math.floor(X), cy = Math.floor(Y), cz = Math.floor(Z); let m = 1
      for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const k = (((cz + c + n) % n) * n * n + ((cy + b + n) % n) * n + ((cx + a + n) % n)) * 3
        const dx = cx + a + pts[k] - X, dy = cy + b + pts[k + 1] - Y, dz = cz + c + pts[k + 2] - Z, d = dx * dx + dy * dy + dz * dz
        if (d < m) m = d
      }
      out[i] = (1 - m) * 255
    }
  }
  const t = new THREE.Data3DTexture(out, S, S, S); t.format = THREE.RGFormat; t.unpackAlignment = 1
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true
  return t
}

const f = (v) => v.toFixed(4)
const shader = (lobes, blur) => /* glsl */`varying vec2 vUv; uniform highp sampler3D tB;
const int N = ${lobes.length}; const vec4 LOBE[N] = vec4[N](${lobes.map((l) => `vec4(${l.map(f).join(',')})`).join(',')});
// 到雲表面的距離：幾個大團平滑相連，再長出大、中、小三層圓泡
float field(vec3 p, float fine){
  float s = 0.; for (int i = 0; i < N; i++) { vec3 d = p - LOBE[i].xyz; d.x = mod(d.x + 1., 2.) - 1.; d.y *= d.y < 0. ? 1.35 : 1.; s += exp(-46. * (length(d) - LOBE[i].w)); }
  float d = -log(s + 1e-9) / 46.; if (d > .15) return d - .09;
  d -= .100 * (texture(tB, p * 1.5 + .13).r - .50) + .030 * (texture(tB, p * 2.5).g - .45);
  if (fine > .5) d -= .011 * (texture(tB, p * 5.5 + .37).g - .5) + .005 * (texture(tB, p * 12.).g - .5);
  return d; }
float dens(float d){ return smoothstep(0., ${f(0.045 * blur)}, -d); }
void main(){
  vec3 p = vec3(vUv.x * 2., vUv.y, .42); float T = 1., lit = 0., amb = 0.;
  // 太陽在畫面中間上方：左右兩團都是朝中間的那面亮
  vec3 L = normalize(vec3(sin(p.x * 3.14159265) * .66, .74, .20));
  for (int i = 0; i < 90; i++) {
    float d = field(p, 1.), h = .009;
    if (d > 0.) h = max(d * .7, .007);
    else {
      float a = 1. - exp(-dens(d) * h * ${f(95 / blur)}), tau = 0., q = .012, was = 0.;
      for (int k = 0; k < 6; k++) { tau += dens(field(p + L * q, 0.)) * (q - was); was = q; q *= 1.75; }
      float up = clamp(.5 + (field(p + vec3(0., .05, 0.), 0.) - d) / .1, 0., 1.);
      float face = clamp(.12 + .86 * (field(p + L * .035, 0.) - d) / .035, 0., 1.); // 面向太陽的程度
      lit += T * a * (.80 * face * exp(-tau * 22.) + .20 * exp(-tau * 6.)); amb += T * a * up; T *= 1. - a;
      if (T < .02) break;
    }
    p.z -= h; if (p.z < -.34) break;
  }
  gl_FragColor = vec4(lit, amb, 0., 1. - T); }`

export function* createClouds(renderer, layers) {
  const targets = layers.map(({ w, h }) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping }))
  function* bake() {
    const noise = yield* bubbles(48), cam = new THREE.Camera(), scene = new THREE.Scene()
    for (const [i, { lobes, blur, w, h }] of layers.entries()) {
      const m = quad(new THREE.ShaderMaterial({ uniforms: { tB: { value: noise } }, vertexShader: QUAD_VERT, fragmentShader: shader(lobes, blur), blending: THREE.NoBlending, depthTest: false, depthWrite: false, toneMapped: false })), rt = targets[i], N = 32
      scene.add(m)
      // 切成直條分次畫，手機顯示卡才不會因為一次算太久而中斷
      rt.scissorTest = true
      yield compile(renderer, scene, cam, rt)
      for (let k = 0; k < N; k++) {
        const was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false
        rt.scissor.set(Math.floor((w * k) / N), 0, Math.ceil(w / N), h); renderer.setRenderTarget(rt); renderer.render(scene, cam)
        renderer.setRenderTarget(was); renderer.autoClear = auto; yield drained(renderer)
      }
      rt.scissorTest = false; scene.remove(m); m.geometry.dispose(); m.material.dispose()
    }
    noise.dispose()
  }
  yield* bake()
  const el = renderer.domElement, again = () => { for (const _ of bake()); }; el.addEventListener('webglcontextrestored', again)
  return { textures: targets.map((t) => t.texture), dispose() { el.removeEventListener('webglcontextrestored', again); targets.forEach((t) => t.dispose()) } }
}

// 暗角、顆粒、換主題時舊背景的圓形退場。都併在畫背景的那一次裡，不另外疊整張畫面
import * as THREE from 'three'
import { quad, QUAD_VERT } from './util.js'

// 暗角用「加深同色」而不是疊黑，四角才不會變髒
const CORNER = { orchard: '#f0a060', island: '#a4dce0', sunset: '#b48ad0', y2k: '#c3b2ff' }
export const GLSL_VIG = /* glsl */`uniform vec3 uCorner; uniform float uGrain, uSeed;
vec3 corner(vec2 uv){ vec2 q = (uv - .5) * 2.; float d = dot(q * q, q * q) * .5; return mix(vec3(1.), uCorner, smoothstep(.12, 1., d) * .6); }
float rnd(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 grain(vec3 c){ if (uGrain < .001) return c; vec2 p = floor(gl_FragCoord.xy); float n = rnd(p + uSeed * 37.) + rnd(p + 91.7 + uSeed * 53.) - 1.; return mix(c, vec3(step(0., n)), abs(n) * uGrain); }
`

export function createPost(renderer) {
  const shared = { uCorner: { value: new THREE.Color() }, uGrain: { value: 0 }, uSeed: { value: 0 } } // 背景、小島、舊背景共用
  const scene = new THREE.Scene(), cam = new THREE.Camera(), aspect = { value: 1.78 }
  const old = quad(new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: QUAD_VERT,
    uniforms: { ...shared, t: { value: null }, uK: { value: 0 }, uO: { value: new THREE.Vector2(0.9, 0.1) }, uAspect: aspect },
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float uK, uAspect; uniform vec2 uO; ${GLSL_VIG}
      void main(){ vec2 a = vec2(uAspect, 1.); float R = length(max(uO, 1. - uO) * a) + .45, d = length((vUv - uO) * a), e = uK * R;
      vec4 c = linearToOutputTexel(vec4(texture2D(t, vUv).rgb, smoothstep(e - .45, e, d))); gl_FragColor = vec4(grain(c.rgb * corner(vUv)), c.a); }`,
  }))
  old.visible = false; scene.add(old)

  const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 500
  let targets = [], turn = 0, amount = phone ? 0 : 0.032
  const size = new THREE.Vector2(), goal = new THREE.Color(), keep = new THREE.Color()
  shared.uGrain.value = amount
  const drop = () => { targets.forEach((t) => t?.dispose()); targets = []; old.material.uniforms.t.value = null }
  return {
    shared, scene, cam, samples: phone ? 0 : 4, // 給 warm() 先編譯
    capture(draw) {
      renderer.getDrawingBufferSize(size); const k = phone ? 0.6 : 1, w = Math.round(size.x * k), h = Math.round(size.y * k)
      turn ^= 1; if (targets[turn] && (targets[turn].width !== w || targets[turn].height !== h)) { targets[turn].dispose(); targets[turn] = null }
      targets[turn] ??= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: phone ? 0 : 4 })
      const auto = renderer.autoClear; renderer.autoClear = false
      keep.copy(shared.uCorner.value); shared.uCorner.value.setRGB(1, 1, 1); shared.uGrain.value = 0 // 留住的畫面不含暗角，貼回去時才加
      renderer.setRenderTarget(targets[turn]); renderer.clear(); draw()
      if (old.visible) { renderer.clearDepth(); renderer.render(scene, cam) } // 換到一半又換：把進行中的畫面一起留住
      renderer.setRenderTarget(null); renderer.autoClear = auto; shared.uCorner.value.copy(keep); shared.uGrain.value = amount
      old.material.uniforms.t.value = targets[turn].texture; old.visible = true
    },
    reveal(k, origin) { const e = k * k * (3 - 2 * k); old.material.uniforms.uK.value = e; if (origin) old.material.uniforms.uO.value.set(...origin) },
    finish() { old.visible = false; drop() },
    setTheme(id, instant) { goal.setStyle(CORNER[id], THREE.LinearSRGBColorSpace); if (instant) shared.uCorner.value.copy(goal) },
    setQuality(q) { amount = shared.uGrain.value = q === 'high' && !phone ? 0.032 : 0 },
    resize(w, h) { aspect.value = w / h },
    update(dt, time) { shared.uCorner.value.lerp(goal, Math.min(1, dt * 4)); shared.uSeed.value = Math.floor(time * 14) % 61 },
    render() { if (old.visible) renderer.render(scene, cam) },
    dispose() { drop(); old.geometry.dispose(); old.material.dispose() },
  }
}

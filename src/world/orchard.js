// 鈷藍果園：橘黃的牆、飄動的樹葉影子、相機下方的影子
import * as THREE from 'three'
import { canvas, rng, quad, QUAD_VERT, GLSL_OUT, acquireNoise, releaseNoise } from './util.js'
import { branch } from './draw.js'

// 樹影貼圖：R、G 各放一根枝條，根部在上緣中間
function* leafMask() {
  const c = canvas(1024, 1024), ctx = c.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1024, 1024); ctx.globalCompositeOperation = 'lighten'
  const o = { leafLen: 236, leafWid: 88, steps: 6, depth: 1, split: 0.42, bend: 0.5 }
  branch(ctx, rng(21), 512, 10, Math.PI / 2, 690, { ...o, fill: '#f00', stem: '#f00' })
  yield
  branch(ctx, rng(64), 512, 10, Math.PI / 2, 640, { ...o, fill: '#0f0', stem: '#0f0' })
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4
  return t
}
// [靠哪邊, 離邊多遠, 高度, 角度, 大小, 哪一根, 模糊, 深淺]
const WIDE = [
  [-1, 0.10, 0.60, 0.25, 0.70, 0, 1.6, 1], [-1, -0.06, 0.40, 0.75, 0.70, 1, 1.4, 1], [-1, 0.34, 0.62, -0.15, 0.55, 1, 1.8, 0.75], [-1, -0.05, 0.12, 0.6, 0.52, 0, 1.0, 1],
  [1, -0.72, 0.62, -0.3, 0.42, 1, 1.4, 0.85], [1, -0.36, 0.62, -0.35, 0.70, 0, 1.4, 1], [1, 0.05, 0.50, -0.7, 0.72, 1, 1.2, 1], [1, 0.07, 0.16, -0.85, 0.62, 0, 0.7, 1], [1, 0.08, -0.08, -1.0, 0.46, 1, 1.6, 0.8],
]
const TALL = [
  [-1, 0.02, 0.56, 0.2, 0.36, 0, 1.2, 1], [-1, -0.03, 0.34, 0.7, 0.32, 1, 1.0, 1], [-1, -0.03, 0.02, 0.8, 0.26, 0, 0.7, 0.9], [-1, 0.22, 0.58, -0.1, 0.26, 1, 1.8, 0.7],
  [1, -0.05, 0.56, -0.25, 0.36, 1, 1.4, 0.9], [1, 0.03, 0.36, -0.75, 0.38, 0, 1.0, 1], [1, 0.03, 0.12, -0.8, 0.3, 1, 1.2, 1], [1, 0.04, -0.12, -1.0, 0.26, 0, 0.7, 0.9], [-1, -0.03, -0.2, 0.9, 0.22, 1, 1.4, 0.8],
]
const N = WIDE.length

export function* createOrchard({ renderer }) {
  const scene = new THREE.Scene(), mask = yield* leafMask(), noise = acquireNoise(renderer)
  const uniforms = {
    tLeaf: { value: mask }, tNoise: { value: noise }, uAspect: { value: 1.78 }, uTime: { value: 0 }, uPtr: { value: new THREE.Vector2() },
    uA: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uB: { value: Array.from({ length: N }, () => new THREE.Vector4()) },
  }
  const wall = quad(new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, uniforms, vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D tLeaf, tNoise; uniform float uAspect, uTime; uniform vec2 uPtr; uniform vec4 uA[${N}], uB[${N}];
    ${GLSL_OUT}
    void main(){
      vec2 s = (vUv - .5) * vec2(uAspect, 1.), p = s + uPtr * vec2(.014, .01);
      // 牆：左上受光比較亮，往右下變深
      vec3 c = mix(vec3(1., .69, .06), vec3(1., .60, .02), smoothstep(-.9, .9, p.x * .6 - p.y));
      c += vec3(.0, .035, .05) * exp(-dot(s - vec2(-.1, .02), s - vec2(-.1, .02)) * 3.);
      float g = texture2D(tNoise, p * 3.1).a - .5; c *= 1. + g * .03;
      // 地面：一條柔和的交界
      float fl = smoothstep(-.33, -.40, s.y); c = mix(c, vec3(1., .67, .08), fl * .75); c = mix(c, vec3(.97, .55, .02), smoothstep(-.42, -.5, s.y) * .6);
      // 樹影：每根枝條各自擺動，重疊的地方更深
      float light = 1.;
      for (int i = 0; i < ${N}; i++) {
        vec4 a = uA[i], b = uB[i]; vec2 q = p - a.xy; float ph = float(i) * 1.7;
        float r = a.z + sin(uTime * .8 + ph) * .055 + sin(uTime * 1.9 + ph * 2.3) * .016;
        q = mat2(cos(r), -sin(r), sin(r), cos(r)) * q / a.w;
        q.x += q.y * q.y * .10 * sin(uTime * 1.25 + ph);
        q += vec2(sin(q.y * 13. + uTime * 2.1 + ph), cos(q.x * 11. + uTime * 1.7 + ph)) * .006;
        vec2 uv = vec2(.5 + q.x, 1. + q.y); if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) continue;
        vec2 m = texture2D(tLeaf, uv, b.y).rg; light *= 1. - .62 * b.z * smoothstep(.1, .9, mix(m.r, m.g, b.x));
      }
      light = mix(1., light, 1. - fl * .85);
      c = mix(c * vec3(.87, .60, .06), c, light);
      gl_FragColor = fromScreen(c, 1.);
    }`,
  }))
  // 相機下方的影子：真的平躺在地上，靠透視變扁
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uK: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uK; ${GLSL_OUT}
      void main(){ vec2 q = (vUv - .5) * 2.; float d = length(q * vec2(1., 1.)), core = length((q - vec2(.12, -.05)) * vec2(1.5, 1.9));
      float a = .42 * smoothstep(1., .1, d) + .42 * smoothstep(1., .0, core); gl_FragColor = fromScreen(vec3(.62, .25, .0), a * uK); }`,
  }))
  blob.rotation.x = -Math.PI / 2; blob.position.set(0.15, -2.0, -0.4); blob.scale.set(5.6, 3.2, 1)
  scene.add(wall, blob)
  return {
    far: scene, detail: [0.62, 720], textures: [mask],
    resize(camera) {
      const a = camera.aspect, list = a < 0.9 ? TALL : WIDE; uniforms.uAspect.value = a
      list.forEach(([side, dx, y, rot, size, ch, blur, k], i) => { uniforms.uA.value[i].set((side * a) / 2 + dx, y, rot, size); uniforms.uB.value[i].set(ch, blur, k, 0) })
    },
    update(dt, time, ptr) { uniforms.uTime.value = time; uniforms.uPtr.value.copy(ptr); blob.material.uniforms.uK.value = 1 - Math.sin(time * 1.1) * 0.08; blob.scale.x = 5.6 + Math.sin(time * 1.1) * 0.12 },
    dispose() { for (const m of [wall, blob]) { m.geometry.dispose(); m.material.dispose() } mask.dispose(); releaseNoise() },
  }
}

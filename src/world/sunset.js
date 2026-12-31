// 檸檬晚霞：漸層天空、左右兩團大積雲、遠處一層小雲。雲的形狀和受光在 clouds.js 烤好，這裡上色、飄動和拉出細絲
import * as THREE from 'three'
import { quad, QUAD_VERT, GLSL_OUT, acquireNoise, releaseNoise } from './util.js'
import { createClouds } from './clouds.js'

// 每團：[x 0～2, y 0～1, 前後, 半徑]。中間刻意留空，讓相機和花跳出來
const NEAR = [
  [0.24, 0.365, 0, 0.155], [0.08, 0.30, 0.02, 0.16], [0.30, 0.22, 0.08, 0.13], [0.455, 0.215, 0.02, 0.105], [0.14, 0.12, 0.10, 0.16], [0.40, 0.05, 0.06, 0.12], [0.60, 0.055, 0, 0.075],
  [1.79, 0.47, 0, 0.165], [1.95, 0.33, 0.02, 0.17], [1.70, 0.27, 0.08, 0.13], [1.545, 0.25, 0.02, 0.11], [1.85, 0.13, 0.10, 0.17], [1.60, 0.07, 0.07, 0.13], [1.395, 0.075, 0, 0.085],
  [0.80, -0.045, 0, 0.07], [1.20, -0.045, 0, 0.075],
]
const FAR = [
  [0.50, 0.25, 0, 0.10], [0.36, 0.20, 0, 0.11], [0.63, 0.16, 0, 0.065], [0.48, 0.13, 0.04, 0.09], [0.78, 0.10, 0, 0.045], [0.16, 0.14, 0, 0.09],
  [1.44, 0.21, 0, 0.085], [1.60, 0.27, 0, 0.11], [1.76, 0.21, 0, 0.11], [1.31, 0.14, 0, 0.055], [1.52, 0.13, 0.04, 0.09], [1.90, 0.12, 0, 0.09],
]

export function* createSunset({ renderer }) {
  const scene = new THREE.Scene(), noise = acquireNoise(renderer), small = Math.min(innerWidth, innerHeight) < 500
  const clouds = yield* createClouds(renderer, [{ lobes: NEAR, blur: 1, w: small ? 768 : 1024, h: small ? 384 : 512 }, { lobes: FAR, blur: 1.5, w: 512, h: 256 }])
  const u = { tNear: { value: clouds.textures[0] }, tFar: { value: clouds.textures[1] }, tNoise: { value: noise }, uAspect: { value: 1.78 }, uTime: { value: 0 }, uPtr: { value: new THREE.Vector2() }, uScale: { value: 1 }, uShift: { value: 0.5 } }
  const sky = quad(new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D tNear, tFar, tNoise; uniform float uAspect, uTime, uScale, uShift; uniform vec2 uPtr;
    ${GLSL_OUT}
    vec3 ramp(vec2 l, float h){ // 陰影桃紫 → 桃紅 → 珊瑚 → 蜜桃亮面；越低越橘
      vec3 a = mix(vec3(.80, .25, .56), vec3(.55, .13, .60), h), b = mix(vec3(.97, .38, .50), vec3(.90, .25, .57), h), d = mix(vec3(1., .54, .47), vec3(1., .46, .52), h), e = vec3(1., .77, .62);
      float v = l.x * .92 + l.y * .16;
      vec3 c = mix(a, b, smoothstep(.03, .34, v)); c = mix(c, d, smoothstep(.26, .70, v)); return mix(c, e, smoothstep(.66, 1.06, v)); }
    vec4 layer(sampler2D t, vec2 uv, float wisp){ // xy 受光和天光、w 覆蓋
      vec2 w = vec2(uv.x * 2., uv.y);
      vec4 n = texture2D(tNoise, w * vec2(1.5, 2.) + vec2(uTime * .004, -uTime * .003)), m = texture2D(tNoise, w * vec2(4., 6.) - vec2(uTime * .007, uTime * .005));
      vec4 s = texture2D(t, vec2(uv.x, clamp(uv.y, .004, .996)));
      float rim = 1. - smoothstep(.55, 1., s.a); // 只有邊緣被吹散，亮面保持平滑
      vec2 k = uv + ((n.rg - .5) * .012 + (m.rg - .5) * .004) * wisp * (.4 + rim);
      if (k.y > .996) return vec4(0.); k.y = max(k.y, .004);
      vec4 c = texture2D(t, k), g = texture2D(t, k, 3.5); // g 是模糊版，當作雲周圍的薄霧
      float strands = smoothstep(.34, .72, n.b * .55 + m.a * .45), a = max(c.a * c.a * (3. - 2. * c.a), g.a * .62 * strands);
      vec2 l = mix(g.rg / max(g.a, .02), c.rg / max(c.a, .02), smoothstep(.05, .5, c.a));
      return vec4(l, 0., clamp(a, 0., 1.)); }
    void main(){
      vec2 p = (vUv - .5) * vec2(uAspect, 1.); float y = vUv.y;
      vec3 c = mix(vec3(1., .56, .36), vec3(1., .36, .47), smoothstep(.0, .34, y)); c = mix(c, vec3(.90, .13, .58), smoothstep(.30, .62, y)); c = mix(c, vec3(.55, .07, .62), smoothstep(.58, .88, y)); c = mix(c, vec3(.34, .04, .53), smoothstep(.84, 1.02, y));
      c += vec3(.12, .10, .02) * exp(-dot(p - vec2(.1, -.12), p - vec2(.1, -.12)) * 5.);
      // 高空薄雲
      vec2 q = vec2(p.x * .55 + uTime * .0025, p.y * 2.1); float w = texture2D(tNoise, q * .8).b * .6 + texture2D(tNoise, q * 2.1 + 3.1).b * .4;
      c = mix(c, vec3(1., .40, .60), smoothstep(.50, .80, w) * .45 * smoothstep(.98, .5, y));
      // 雲來回慢慢漂，不會一直往同一邊跑，中間才能一直留空
      float drift = sin(uTime * .12);
      vec4 f = layer(tFar, vec2((p.x + uPtr.x * .010 + drift * .035) / (2.1 * uScale) + uShift, (y - .03 + uPtr.y * .006) / (1.05 * uScale)), 1.);
      c = mix(c, mix(ramp(f.xy, y), c, .42), f.a * .85);
      vec4 g = layer(tNear, vec2((p.x + uPtr.x * .024 + drift * .075) / (2.3 * uScale) + uShift, (y + uPtr.y * .014) / (1.15 * uScale)), 1.);
      c = mix(c, ramp(g.xy, y), g.a);
      gl_FragColor = fromScreen(c, 1.);
    }`,
  }))
  scene.add(sky)
  return {
    far: scene, detail: [0.7, 820], textures: [],
    // 直式太窄，兩團在畫面外：改看貼圖接縫處，左右兩團合成下方一大團
    resize(camera) { const a = camera.aspect, tall = a < 0.9; u.uAspect.value = a; u.uScale.value = tall ? 0.52 : Math.max(0.8, a / 1.78); u.uShift.value = tall ? 0 : 0.5 },
    update(dt, time, ptr) { u.uTime.value = time; u.uPtr.value.copy(ptr) },
    dispose() { sky.geometry.dispose(); sky.material.dispose(); clouds.dispose(); releaseNoise() },
  }
}

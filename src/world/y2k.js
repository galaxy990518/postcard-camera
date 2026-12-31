// 千禧泡泡：水藍的乾淨天空、一片圓潤的粉紫果凍地面、幾顆大泡泡。刻意留空，讓相機和花束當主角
import * as THREE from 'three'
import { quad, QUAD_VERT, GLSL_OUT } from './util.js'

// 泡泡：[靠哪邊, 離邊多遠, y, 半徑, 裡面帶多少粉]。少而大
const WIDE = [[-1, 0.215, -0.060, 0.185, 0.9], [1, -0.085, -0.115, 0.235, 0.25], [1, -0.420, 0.045, 0.050, 0.7], [-1, 0.475, -0.215, 0.040, 0.3]]
const TALL = [[-1, 0.030, -0.215, 0.115, 0.9], [1, -0.030, 0.405, 0.075, 0.6], [1, -0.050, -0.175, 0.085, 0.25], [-1, 0.110, 0.375, 0.034, 0.3]]
// 只有兩顆星芒：[靠哪邊, 離邊多遠, y, 大小]
const STARS_W = [[-1, 0.345, 0.060, 0.060], [1, -0.255, 0.065, 0.045]]
const STARS_T = [[-1, 0.120, -0.115, 0.036], [1, -0.090, 0.462, 0.030]]
const N = WIDE.length, M = STARS_W.length

export function* createY2k() {
  const far = new THREE.Scene(), vecs = (n) => Array.from({ length: n }, () => new THREE.Vector4())
  yield
  const u = { uAspect: { value: 1.78 }, uTime: { value: 0 }, uPtr: { value: new THREE.Vector2() }, uPx: { value: 0.001 }, uArc: { value: new THREE.Vector2() }, uB: { value: vecs(N) }, uS: { value: vecs(M) } }
  const sky = quad(new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform float uAspect, uTime, uPx; uniform vec2 uPtr, uArc; uniform vec4 uB[${N}], uS[${M}];
    ${GLSL_OUT}
    float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float edge(float x){ return uArc.x - uArc.y * x * x; } // 果凍地面的上緣，中間高兩邊低
    vec3 film(float t){ return mix(vec3(1., .58, .88), mix(vec3(.55, .95, 1.), vec3(.76, .62, 1.), .5 + .5 * cos(6.28318 * t * 1.7)), .5 + .5 * cos(6.28318 * t)); } // 泡泡的虹彩，只用粉、水藍、丁香紫
    // k：0 只有泡泡本身，1 含亮面
    vec3 balls(vec3 c, vec2 p, float px, float k){
      for (int i = 0; i < ${N}; i++) {
        vec4 b = uB[i]; vec2 d = (p - b.xy) / b.z; float l = dot(d, d), aa = 2. * px / b.z; if (l > 1. + aa) continue;
        float z = sqrt(max(0., 1. - l)), f = 1. - z, g; vec3 ir = film(f * .75 + d.x * .20 - d.y * .26 + uTime * .015);
        vec3 m = mix(c, vec3(1., .62, .90), b.w * (.30 + .34 * smoothstep(.6, -.9, d.y))); m = mix(m, ir, pow(f, 1.15) * .85); m = mix(m, vec3(1.), smoothstep(.86, 1., l) * .5);
        vec2 q = d - vec2(-.44, .46); q = mat2(.76, .65, -.65, .76) * q; g = smoothstep(1., .72, length(q / vec2(.30, .145))); m = mix(m, vec3(1.), g * .95 * k);
        q = d - vec2(-.70, .10); g = smoothstep(1., .6, length(q / vec2(.055, .075))); m = mix(m, vec3(1.), g * .85 * k);
        q = d - vec2(.50, -.52); q = mat2(.72, .69, -.69, .72) * q; g = smoothstep(1., .2, length(q / vec2(.26, .06))); m = mix(m, vec3(1.), g * .55 * k);
        c = mix(c, m, smoothstep(1. + aa, 1. - aa, l));
      }
      return c; }
    float spark(vec2 d, float s){ d = abs(d) / s; float a = max(0., 1. - d.x), b = max(0., 1. - d.y); return a * a * exp(-d.y * mix(46., 13., a)) + b * b * exp(-d.x * mix(46., 13., b)) + .8 * exp(-dot(d, d) * 40.); }
    void main(){
      vec2 p = (vUv - .5) * vec2(uAspect, 1.) + uPtr * vec2(.008, .005), g; float y = edge(p.x), h = p.y - y, d = max(0., -h); vec3 c = vec3(0.), b;
      if (h > -uPx) {
        float k = max(h, 0.); c = mix(vec3(.62, .93, 1.), vec3(.36, .83, 1.), smoothstep(.02, .26, k)); c = mix(c, vec3(.22, .60, 1.), smoothstep(.22, .74, k));
        c = mix(c, vec3(.76, .74, 1.), smoothstep(.17, .0, k) * .75); c = mix(c, vec3(1., .74, .95), exp(-k * 26.) * .8); // 貼著地面染一點丁香紫和粉
        g = p - vec2(-.05, .02); c = mix(c, vec3(.70, .97, 1.), .45 * exp(-dot(g, g) * 5.));
        c = balls(c, p, uPx, 1.);
      }
      if (h < uPx) {
        b = mix(vec3(1., .70, .92), vec3(.88, .60, 1.), smoothstep(.0, .16, d)); b = mix(b, vec3(.70, .50, 1.), smoothstep(.10, .42, d));
        b = mix(b, balls(b, vec2(p.x, y + d * 1.12), uPx * 3., .5), .42 * smoothstep(.24, .0, d)); // 亮面地板上淡淡的倒影
        g = (p - vec2(-.42 * uAspect * .5, y - .055)) * vec2(1.5, 15.); b = mix(b, vec3(1., .88, .97), .55 * exp(-dot(g, g))); // 一道柔和的亮面
        b = mix(b, vec3(1., .92, .98), exp(-d * 150.) * .85); // 果凍邊緣透亮
        g = (p - vec2(.02, uArc.x - .215)) * vec2(2.0, 8.5); b = mix(b, vec3(.52, .28, .92), .42 * exp(-dot(g, g) * 1.1)); // 相機的影子
        c = mix(b, c, smoothstep(-uPx, uPx, h));
      }
      for (int i = 0; i < ${M}; i++) { vec4 k = uS[i]; c += vec3(1.) * spark(p - k.xy, k.z * (.8 + .2 * sin(uTime * .9 + k.w))) * (.7 + .3 * sin(uTime * 1.3 + k.w * 2.)); }
      c += (h1(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 200.; // 打散色階，大片漸層才沒有色帶
      gl_FragColor = fromScreen(c, 1.);
    }`,
  }))
  far.add(sky); let list = WIDE, stars = STARS_W, half = 0.89
  return {
    far, detail: [1, 1000], textures: [],
    resize(camera) {
      const a = camera.aspect, tall = a < 0.9; u.uAspect.value = a; half = a / 2; list = tall ? TALL : WIDE; stars = tall ? STARS_T : STARS_W
      u.uArc.value.set(tall ? -0.255 : -0.215, tall ? 0.22 : 0.105)
    },
    grainSize(px) { u.uPx.value = Math.max(0.001, px) },
    update(dt, time, ptr) {
      u.uTime.value = time; u.uPtr.value.copy(ptr)
      list.forEach(([side, dx, y, r, pink], i) => { const near = r * 0.10; u.uB.value[i].set(side * half + dx + Math.sin(time * 0.23 + i * 2.1) * 0.012 + ptr.x * near, y + Math.sin(time * (0.42 + i * 0.05) + i * 1.7) * (0.006 + 0.03 * r) + ptr.y * near * 0.6, r, pink) })
      stars.forEach(([side, dx, y, s], i) => u.uS.value[i].set(side * half + dx, y, s, i * 2.4))
    },
    dispose() { sky.geometry.dispose(); sky.material.dispose() },
  }
}

// y2k 的 HELLO：銀漆外框、中間嵌一條桃紅半透明窗的科技字，有斜邊和厚度。字形是幾條算式，先烤成「離邊緣多遠」的貼圖，畫的時候再打光，放多大都平滑
import * as THREE from 'three'
import { quad, QUAD_VERT } from './util.js'
import { GLSL_ROOM, hex } from './y2k-kit.js'

const WIDTHS = [1.02, 0.9, 0.84, 0.84, 1.06], GAP = 0.03, PAD = 0.12 // H E L L O 的相對寬度；PAD 要裝得下側面的厚度
const BAKE = /* glsl */`varying vec2 vUv; uniform vec4 uCell[5]; uniform float uSum, uT;
float rm(float a, float b, float k){ return a < k && b < k ? k - length(k - vec2(a, b)) : min(a, b); } // 兩條邊夾出圓角
float bar(vec2 p, vec2 c, vec2 h, float k){ vec2 q = h - abs(p - c); return rm(q.x, q.y, k); }
float ring(vec2 p, vec2 lo, vec2 hi, float R){ vec2 q = abs(p - (lo + hi) * .5) - (hi - lo) * .5 + R; return uT - abs(length(max(q, 0.)) + min(max(q.x, q.y), 0.) - R); } // 沿圓角方框走的一條粗線
// 字裡面是正的，等於離邊緣多遠；uT 是筆畫的一半
float field(vec2 p, int k, float w){
  float T = uT, a = w * .5, b = .5, c = .045, R = min(.2, a - T);
  if (k == 0) return max(max(bar(p, vec2(-a + T, 0.), vec2(T, b), c), bar(p, vec2(a - T, 0.), vec2(T, b), c)), bar(p, vec2(0.), vec2(a, T), c));
  if (k == 1) return max(rm(ring(p, vec2(-a + T, -b + T), vec2(4., b - T), R), a - p.x, c), bar(p, vec2(-.07 * w, 0.), vec2(a - .07 * w, T), c));
  if (k < 4) return rm(rm(ring(p, vec2(-a + T, -b + T), vec2(4., 4.), R), a - p.x, c), b - p.y, c);
  return ring(p, vec2(-a + T, -b + T), vec2(a - T, b - T), min(a - T, b - T) * .8); }
void main(){
  float x = vUv.x * uSum; int k = 0; for (int i = 0; i < 5; i++) if (x >= uCell[i].x) k = i;
  vec2 p = vec2(x - uCell[k].x - uCell[k].y * .5, (vUv.y - .5) * ${(1 + PAD * 2).toFixed(3)}); float w = uCell[k].z, e = .003;
  vec2 g = vec2(field(p + vec2(e, 0.), k, w) - field(p - vec2(e, 0.), k, w), field(p + vec2(0., e), k, w) - field(p - vec2(0., e), k, w)) / (2. * e);
  gl_FragColor = vec4(field(p, k, w), g, 1.); }`

export function createBalloon(renderer) {
  const cells = { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, sum = { value: 1 }, thick = { value: 0.12 }, rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
  const baker = quad(new THREE.ShaderMaterial({ uniforms: { uCell: cells, uSum: sum, uT: thick }, vertexShader: QUAD_VERT, fragmentShader: BAKE, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending })), bakeScene = new THREE.Scene(), cam = new THREE.Camera(); bakeScene.add(baker)
  const u = { t: { value: rt.texture }, uTime: { value: 0 }, uShow: { value: 0 }, uFade: { value: 1 }, uSoft: { value: 0 }, uPtr: { value: new THREE.Vector2() }, uT: thick, uSum: sum }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: u,
    // 每個字各自輕輕晃，出場時一個接一個鼓起來
    vertexShader: /* glsl */`attribute vec4 aMid; attribute float aW; varying vec2 vUv; varying vec3 vL; varying float vOn; uniform float uTime, uShow;
      void main(){ vUv = uv; float i = aMid.z, k = clamp(uShow * 1.9 - i * .18, 0., 1.), s = 1. + (k - 1.) * (1. - k) * -1.1 - (1. - k) * (1. - k) * .55, a = sin(uTime * .8 + i * 1.3) * .010; vOn = smoothstep(0., .35, k);
        vec2 d = (position.xy - aMid.xy) * s; d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d; d.y += sin(uTime * .95 + i * 1.15) * .010; vec2 p = aMid.xy + d; vL = vec3(position.xy - aMid.xy, aW);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0., 1.); }`,
    fragmentShader: /* glsl */`varying vec2 vUv; varying vec3 vL; varying float vOn; uniform sampler2D t; uniform float uFade, uSoft, uT, uSum; uniform vec2 uPtr; ${GLSL_ROOM}
      float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main(){ vec4 s = texture2D(t, vUv); float d = s.x, px = max(fwidth(d), 1e-4), aa = min(px * (1. + uSoft * 9.), .06), face = clamp(d / aa + .5, 0., 1.);
        // 側面的厚度：往右下看，第一個碰到字的地方就是側壁
        vec2 D = vec2(.050 - uPtr.x * .030, -.085 - uPtr.y * .02), uvk = vec2(1. / uSum, 1. / ${(1 + PAD * 2).toFixed(3)}); float wall = 0., deep = 1.; vec2 wn = vec2(0., -1.);
        if (face < 1.) for (int i = 1; i <= 14; i++) { float k = float(i) / 14.; vec4 q = texture2D(t, vUv - D * k * uvk); float c = clamp(q.x / aa + .5, 0., 1.); if (c > wall) { if (wall < .5) { deep = k; wn = q.yz; } wall = c; } }
        float alpha = max(face, wall); if (alpha <= .002) discard; vec3 v = normalize(vec3(-vL.x * .10 - uPtr.x * .10, -vL.y * .12 - uPtr.y * .08, 1.));
        vec3 side = satin(reflect(-v, normalize(vec3(-wn, .25)))) * .95; side = mix(side, ${hex('#ff4fae')}, .22 + .5 * deep); side *= mix(1., .82, deep);
        // 正面：斜邊、銀漆、細溝、桃紅窗
        float edge = uT * .56, in1 = d - edge, core = clamp(in1 / (uT - edge), 0., 1.), slope = d < .03 ? mix(1.7, .10, smoothstep(.004, .030, d)) : .10; vec3 n = normalize(vec3(-s.yz * slope, 1.)), r = reflect(-v, n);
        vec3 c = satin(vec3(r.x, r.y + .24 * vL.y + .10, r.z)); c = mix(c, room(r), smoothstep(.030, .008, d) * .45); c += (h1(floor(gl_FragCoord.xy)) - .5) * .055 * (1. - uSoft); // 銀漆的細顆粒
        n = normalize(vec3(-s.yz * mix(1.5, 0., pow(core, .55)), 1.)); r = reflect(-v, n); float nv = clamp(dot(n, v), 0., 1.), q = vL.x * 210., rib = 1. - smoothstep(.6, 2.2, fwidth(q));
        vec3 gel = mix(${hex('#ff6fbd')}, ${hex('#ff1f96')}, smoothstep(.0, .8, core)); gel *= 1. + .16 * cos(q) * rib * core; gel = mix(gel, ${hex('#ff9ed2')}, pow(1. - nv, 1.2) * smoothstep(.2, -.8, dot(n.xy, vec2(-.4, .9))) * 1.6);
        gel = mix(gel, vec3(1.), lamps(r, .10) * .85 + .34 * smoothstep(-.1, .5, vL.y)); gel = mix(gel, room(r), .10);
        float w = max(px, .002) + uSoft * .012, groove = smoothstep(.009 + w, .009, abs(in1)); c = mix(c, gel, smoothstep(-w, w, in1)); c = mix(c, ${hex('#3a1238')}, groove * (.85 - uSoft * .35)); c += vec3(1.) * smoothstep(.006 + w, .006, abs(in1 + .017)) * .35;
        c = mix(side, c, face); c = mix(c, ${hex('#bfe2ff')}, uSoft * .24); // 失焦時淡一點、藍一點，退到後面
        gl_FragColor = vec4(clamp(c, 0., 1.), alpha * uFade * vOn); }`,
  })
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.name = 'HELLO'; mesh.renderOrder = -10; mesh.frustumCulled = false; mesh.visible = false
  let ratio = 0, tall = 0, dirty = true
  function bake() {
    dirty = false; const unit = (ratio - GAP * 4) / WIDTHS.reduce((a, b) => a + b), pos = [], uv = [], mid = [], wide = [], index = []; let x = -ratio / 2, at = 0; const boxes = WIDTHS.map((w) => { const W = w * unit, b = [x, W, at]; x += W + GAP; at += W + PAD * 2; return b })
    boxes.forEach(([x0, W, a], i) => {
      cells.value[i].set(a, W + PAD * 2, W, 0); const o = i * 4
      for (const [k, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(x0 - PAD + k * (W + PAD * 2), -0.5 - PAD + v * (1 + PAD * 2), 0); uv.push((a + k * (W + PAD * 2)) / at, v); mid.push(x0 + W / 2, 0, i, 0); wide.push(W) }
      index.push(o, o + 1, o + 2, o, o + 2, o + 3)
    })
    thick.value = Math.min(0.122, unit * 0.2); const g = mesh.geometry; g.setIndex(index); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(wide, 1)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 4)); sum.value = at
    const H = Math.round(Math.min(480, Math.max(160, tall))), W = Math.min(2560, Math.round((H * at) / (1 + PAD * 2))); rt.setSize(W, H)
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(bakeScene, cam); renderer.setRenderTarget(was)
  }
  const again = () => { dirty = true }; renderer.domElement.addEventListener('webglcontextrestored', again)
  return {
    mesh, uniforms: u,
    // w、h：字在畫面上的寬高（世界單位）；px：高度有幾個像素
    resize(w, h, px) { const k = w / h; mesh.scale.set(h, h, 1); if (Math.abs(k - ratio) > 0.01 || Math.abs(px - tall) > 24) { ratio = k; tall = px; dirty = true } },
    update(time, ptr) { u.uTime.value = time; u.uPtr.value.copy(ptr); mesh.visible = u.uShow.value > 0.001; if (mesh.visible && dirty) bake() },
    ready() { if (dirty) bake() },
    dispose() { renderer.domElement.removeEventListener('webglcontextrestored', again); rt.dispose(); baker.geometry.dispose(); baker.material.dispose(); mesh.geometry.dispose(); mat.dispose() },
  }
}

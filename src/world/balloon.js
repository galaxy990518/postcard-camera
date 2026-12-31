// y2k 的 HELLO：圓胖的珠光充氣字。字的骨架是幾根線，先烤成「厚度和斜面」的貼圖，畫的時候再打光，放多大都平滑
import * as THREE from 'three'
import { quad, QUAD_VERT } from './util.js'

const WIDTHS = [1.04, 0.92, 0.88, 0.88, 1.14], GAP = 0.015, PAD = 0.05 // H E L L O 的相對寬度
const BAKE = /* glsl */`varying vec2 vUv; uniform vec4 uCell[5]; uniform float uSum;
float seg(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; float h = clamp(dot(q, d) / dot(d, d), 0., 1.); q -= d * h; return 1. - dot(q, q) / (r * r); }
float add(float s, float q){ return s + exp(7. * q); }
float thick(int k, float w){ return min(.224, w * .222) * (k == 4 ? .84 : 1.); } // O 細一點，中間的洞才看得到
// 0 是外緣，1 是最厚的地方
float field(vec2 p, int k, float w){
  float r = thick(k, w), a = w * .5 - r, b = .5 - r, s = 1e-9;
  if (k == 0) { s = add(s, seg(p, vec2(-a, -b), vec2(-a, b), r)); s = add(s, seg(p, vec2(a, -b), vec2(a, b), r)); s = add(s, seg(p, vec2(-a, 0.), vec2(a, 0.), r * .86)); }
  else if (k == 1) { float t = min(r, .143), y = .5 - t, x = w * .5 - t; s = add(s, seg(p, vec2(-a, -b), vec2(-a, b), r)); s = add(s, seg(p, vec2(-a, y), vec2(x, y), t)); s = add(s, seg(p, vec2(-a, 0.), vec2(x * .82, 0.), t)); s = add(s, seg(p, vec2(-a, -y), vec2(x, -y), t)); }
  else if (k < 4) { s = add(s, seg(p, vec2(-a, -b), vec2(-a, b), r)); s = add(s, seg(p, vec2(-a, -b), vec2(a, -b), r)); }
  else { float m = min(a, b); vec2 q = abs(p) - vec2(a, b) + m; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - m; s = add(s, 1. - d * d / (r * r)); }
  return max(log(s) / 7., -1.); } // 收住下限，相鄰兩格的交界才不會漏出細線
void main(){
  float x = vUv.x * uSum; int k = 0; for (int i = 0; i < 5; i++) if (x >= uCell[i].x) k = i;
  vec2 p = vec2(x - uCell[k].x - uCell[k].y * .5, (vUv.y - .5) * ${(1 + PAD * 2).toFixed(3)}); float w = uCell[k].z, r = thick(k, w), e = .004;
  float q = field(p, k, w); vec2 g = vec2(field(p + vec2(e, 0.), k, w) - field(p - vec2(e, 0.), k, w), field(p + vec2(0., e), k, w) - field(p - vec2(0., e), k, w)) / (2. * e) * r * .5;
  gl_FragColor = vec4(q, g, 1.); }`

export function createBalloon(renderer) {
  const cells = { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, sum = { value: 1 }, rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
  const baker = quad(new THREE.ShaderMaterial({ uniforms: { uCell: cells, uSum: sum }, vertexShader: QUAD_VERT, fragmentShader: BAKE, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending })), bakeScene = new THREE.Scene(), cam = new THREE.Camera(); bakeScene.add(baker)
  const u = { t: { value: rt.texture }, uTime: { value: 0 }, uShow: { value: 0 }, uFade: { value: 1 }, uPtr: { value: new THREE.Vector2() } }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: u,
    // 每個字各自輕輕晃，出場時一個接一個鼓起來
    vertexShader: /* glsl */`attribute vec4 aMid; attribute float aW; varying vec2 vUv; varying vec3 vL; varying float vOn; uniform float uTime, uShow;
      void main(){ vUv = uv; float i = aMid.z, k = clamp(uShow * 1.9 - i * .18, 0., 1.), s = 1. + (k - 1.) * (1. - k) * -1.1 - (1. - k) * (1. - k) * .55, a = sin(i * 2.4 + .6) * .040 + sin(uTime * .8 + i * 1.3) * .012; vOn = smoothstep(0., .35, k);
        vec2 d = (position.xy - aMid.xy) * s; d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d; d.y += sin(uTime * .95 + i * 1.15) * .010; vec2 p = aMid.xy + d; vL = vec3(position.xy - aMid.xy, aW);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0., 1.); }`,
    fragmentShader: /* glsl */`varying vec2 vUv; varying vec3 vL; varying float vOn; uniform sampler2D t; uniform float uFade; uniform vec2 uPtr;
      void main(){ vec4 s = texture2D(t, vUv); float q = s.x, aa = max(fwidth(q), 1e-4), alpha = clamp(q / aa + .5, 0., 1.); if (alpha <= 0.) discard;
        vec3 n = normalize(vec3(-s.yz, sqrt(max(q, 0.)) + .02)); float f = 1. - n.z;
        vec3 P = vec3(vL.xy, sqrt(max(q, 0.)) * .2), L = normalize(vec3(-vL.z * .42 - uPtr.x * .15, .78 + uPtr.y * .15, .62) - P); float top = dot(n.xy, normalize(vec2(-.5, .86)));
        // 珠光：受光面是白的，往下染粉、往右染丁香紫，邊緣透一圈亮粉。留白給相機和花
        vec3 c = mix(vec3(1., .80, .93), vec3(1., .96, 1.), smoothstep(-.1, .75, top)); c = mix(c, vec3(1., .46, .80), smoothstep(.05, .9, -top) * .92); c = mix(c, vec3(.72, .60, 1.), smoothstep(.25, .95, n.x - n.y * .25) * .75);
        c = mix(c, vec3(1., .50, .82), smoothstep(.40, .74, f) * smoothstep(1., .76, f) * .50); c = mix(c, vec3(1., .90, .98), smoothstep(.80, 1., f) * .85);
        // 亮面：燈離得近，每個圓弧上只留一小塊圓潤的反光，外圍一圈柔的
        float g = dot(n, normalize(L + vec3(0., 0., 1.))); c = mix(c, vec3(1.), smoothstep(.88, .985, g) * .55); c = mix(c, vec3(1.), smoothstep(.966, .976, g));
        gl_FragColor = vec4(c, alpha * uFade * vOn); }`,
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
    const g = mesh.geometry; g.setIndex(index); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(wide, 1)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 4)); sum.value = at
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

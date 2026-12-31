// 銀粉千禧：水藍天空往下化成銀白，亮面地板有網格；後面是真的立體物件（流線體、圓環、玻璃球），地板上有倒影
// 和丙手機同一種語言，但更鮮豔、更有前後
import * as THREE from 'three'
import { quad, QUAD_VERT, GLSL_OUT } from './util.js'
import { GLSL_ROOM, hex } from './y2k-kit.js'

const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z)
// 兩種版面。ring：[x, y, z, 縮放]；ball：[x, y, z, 半徑]；floor：地板高度；path：流線體經過的點
const WIDE = {
  floor: -2.12, ring: [0.15, 0.05, -4.4, 1], balls: [[-4.35, -0.42, -2.6, 0.78], [4.75, -0.72, -2.2, 0.66], [3.75, 0.62, -5.2, 0.42]],
  bits: [[-3.15, -1.55, -1.2, 0.2, 0.5], [3.35, -1.62, -0.6, 0.17, -0.4], [-5.6, 0.55, -5, 0.3, 0.3], [5.9, 0.4, -4.6, 0.26, -0.5]],
  path: [[[-9.5, -1.7, -7], [-6.2, -1.25, -4.6], [-3.2, -0.1, -4.2], [0, 0.35, -5.6], [3.4, -0.25, -5.4], [6.4, 0.35, -4.2], [9.5, 1.9, -4]], [[-9, 1.2, -8], [-5.4, 0.55, -6.2], [-1.8, -0.95, -5.2], [2.2, -1.15, -4.6], [5.4, -0.35, -5.4], [9.5, -0.9, -6]], [[-8, -0.4, -6.4], [-4.6, 0.3, -5.6], [0, -0.7, -6.8], [4.2, 0.75, -6.2], [8.5, 0.2, -5]]],
}
const TALL = {
  floor: -3.0, ring: [0.05, 0.05, -4.4, 0.9], balls: [[-2.0, -1.75, -2.2, 0.56], [2.05, 4.0, -4.6, 0.72], [-2.35, 5.0, -5.2, 0.42]],
  bits: [[-1.5, -2.62, -0.4, 0.17, 0.5], [1.7, -2.5, -1, 0.2, -0.4], [2.3, -1.35, -3.6, 0.22, 0.3], [-2.7, 1.7, -5, 0.22, -0.5]],
  path: [[[-6, -2.3, -6], [-3.4, -1.7, -4.6], [-1.2, -0.7, -4.4], [1.2, 0.2, -5.4], [3.4, 0.9, -5], [6, 2.6, -4.4]], [[-6, 1.9, -7], [-3, 0.9, -6], [-0.4, -1.0, -5.2], [2.4, -1.75, -4.8], [6, -1.2, -6]], [[-6, 4.6, -7], [-3, 4.9, -6.4], [0, 5.3, -7], [3, 4.6, -6.4], [6, 5.2, -6]]],
}
const PINK = '#ff1f93', AQUA = '#19c9ff', SKY_HAZE = '#dff3ff'

// —— 遠景：天空、光暈、細線、地板 ——
const SKY = /* glsl */`varying vec2 vUv; uniform float uAspect, uTime, uPx, uTan, uEye, uFloor, uSoft; uniform vec2 uPtr; uniform sampler2D tNear;
${GLSL_OUT}
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ln(float d, float w){ float px = max(fwidth(d), 1e-5); return smoothstep(w + px, w, abs(d)); }
vec3 sky(vec2 p){
  float y = p.y; vec3 c = mix(${hex('#eefaff')}, ${hex('#8fe4ff')}, smoothstep(-.10, .16, y)); c = mix(c, ${hex('#2fb6ff')}, smoothstep(.10, .40, y)); c = mix(c, ${hex('#1478ff')}, smoothstep(.34, .62, y + .12 * abs(p.x)));
  vec2 g = p - vec2(.0, .02); c = mix(c, vec3(1.), .8 * exp(-dot(g, g) * 7.));                                                  // 相機後面一團白光
  g = p - vec2(.62 * uAspect * .5 + .12, -.02); c = mix(c, ${hex('#ff86c6')}, .62 * exp(-dot(g * vec2(1., 1.5), g) * 9.));     // 右邊透一塊桃紅
  g = p - vec2(-.80 * uAspect * .5, -.06); c = mix(c, ${hex('#ff9fd4')}, .5 * exp(-dot(g * vec2(1., 1.8), g) * 12.));
  return c; }
float grid(vec2 q, float w){ vec2 e = abs(fract(q) - .5), f = fwidth(q); vec2 l = smoothstep(f * 1.3 + w, f * .3 + w, .5 - e) * clamp(1.2 - f * 2.6, 0., 1.); return max(l.x, l.y); }
void main(){
  vec2 p = (vUv - .5) * vec2(uAspect, 1.) + uPtr * vec2(.006, .004); vec3 c = sky(p); float t = -uFloor / max(-p.y * 2. * uTan, 1e-4), far = smoothstep(34., 10., t);
  // 天上的細線：兩圈刻度、十字、斜斜的掃描線
  vec2 o = p - vec2(-.60 * uAspect * .5, .16); float r = length(o), a = atan(o.y, o.x) + uTime * .02, lineK = 1. - uSoft;
  c = mix(c, vec3(1.), lineK * (.55 * ln(r - .235, .0008) + .75 * ln(r - .250, .0022) * step(.35, fract(a * .4775)) + .6 * smoothstep(.14, .08, abs(fract(a * 11.459) - .5)) * step(.212, r) * step(r, .226)));
  o = p - vec2(.70 * uAspect * .5, .10); r = length(o); a = atan(o.y, o.x) - uTime * .025;
  c = mix(c, vec3(1.), lineK * (.5 * ln(r - .165, .0008) + .7 * ln(r - .150, .0020) * step(.5, fract(a * .3183 + .2))));
  vec2 g = abs(fract(p * 5. + .5) - .5) / 5.; c = mix(c, vec3(1.), lineK * .7 * step(min(g.x, g.y), max(.0010, uPx * .7)) * step(max(g.x, g.y), .0085) * smoothstep(.05, .2, abs(p.x)) * smoothstep(-.05, .1, p.y));
  if (p.y < 0.) { // 地板：真的透視，和立體物件的倒影對得上
    vec2 w = vec2(p.x * 2. * uTan * t, uEye - t); float near = smoothstep(14., 4.5, t);
    vec3 m = sky(vec2(p.x, -p.y * .9)); vec3 b = mix(${hex('#f4f2fb')}, m, .42); b = mix(b, ${hex('#ff9dcf')}, .78 * smoothstep(.10, .56, -p.y + .05 * sin(p.x * 3. + 1.))); b = mix(b, ${hex('#ff4aa6')}, .62 * smoothstep(.30, .62, -p.y + .10 * abs(p.x)));
    b = mix(b, ${hex('#ff2f98')}, .75 * grid(w * .5, .006) * far * mix(.55, .85, near)); b = mix(b, vec3(1.), .55 * grid(w * .5 + .02, .003) * near);
    vec2 k = w * vec2(.40, .62); b = mix(b, ${hex('#a8488f')}, .42 * exp(-dot(k, k) * .8));                                       // 相機的影子
    k = vec2(p.x + .30 * uAspect, p.y + .33) * vec2(1.3, 15.); b = mix(b, vec3(1.), .55 * exp(-dot(k, k)));                      // 一道光斜過地板
    c = mix(c, b, far * smoothstep(0., .02 + uSoft * .03, -p.y)); }
  if (uSoft > .5) { vec4 s = vec4(0.); for (int i = 0; i < 24; i++) { float q = float(i) * 2.4, d = .0052 * sqrt(float(i) + .5); s += textureLod(tNear, vUv + vec2(cos(q) / uAspect, sin(q)) * d, 2.4); } s /= 24.; c = c * (1. - s.a) + s.rgb; } // 失焦：立體物件先畫小張再糊開
  c += (h1(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 200.; // 打散色階，大片漸層才沒有色帶
  gl_FragColor = fromScreen(c, 1.); }`

// —— 立體物件的材質：0 鉻、1 銀漆、2 亮面塑膠、3 玻璃 ——
const VERT = /* glsl */`varying vec3 vN, vW, vC; varying vec2 vUv;
void main(){ mat4 M = modelMatrix; vC = vec3(1.);
#ifdef USE_INSTANCING
  M = M * instanceMatrix;
#endif
  vec4 w = M * vec4(position, 1.); vW = w.xyz; vN = mat3(M) * normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`
const FRAG = /* glsl */`varying vec3 vN, vW; varying vec2 vUv; uniform vec3 uColor; uniform float uKind, uFloor, uMirror, uBlur; ${GLSL_ROOM}
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n; float nv = clamp(dot(n, v), 0., 1.), f = pow(1. - nv, 3.), alpha = 1.; vec3 r = reflect(-v, n), c;
  if (uKind < .5) c = room(r) * mix(vec3(1.), uColor, .5);
  else if (uKind < 1.5) c = satin(r) * uColor + room(r) * f * .3;
  else if (uKind < 2.5) { // 半透明塑膠：邊緣透光，裡面看得到直條紋
    vec3 deep = uColor * uColor * .92, rim = mix(uColor, vec3(1.), .5); c = mix(deep, rim, pow(1. - nv, 1.6)); float th = pow(clamp(dot(n, normalize(vec3(.4, -.75, .4))) * .6 + .45, 0., 1.), 2.); c += uColor * th * .45;
    float q = vUv.x * 260., s = 1. - smoothstep(.5, 2., fwidth(q)); c *= 1. + .13 * cos(q) * s * nv; c = mix(c, room(r), .10 + .5 * f); c = mix(c, vec3(1.), lamps(r, .07) * .9); }
  else { // 玻璃球：看進去是上下顛倒的房間
    vec3 d = refract(-v, n, .74), q = room(normalize(vec3(-d.x, -d.y * 1.6 + .1, d.z))); c = mix(q, q * uColor * 1.2, .7); c = mix(c, room(r), .16 + .7 * f); float l = lamps(r, .05); alpha = clamp(.30 + .75 * pow(1. - nv, 1.5) + l, 0., 1.); c = mix(c, vec3(1.), l * .95) + .25 * pow(1. - nv, 4.); }
  c = mix(c, ${hex(SKY_HAZE)}, smoothstep(-3.2, -9.5, vW.z) * .62);                                                              // 越遠越淡，才有前後
  if (uMirror > .5) alpha *= .50 * exp(-max(uFloor - vW.y, 0.) * .75);
  gl_FragColor = vec4(clamp(c, 0., 1.), alpha); if (uBlur > .5) return; gl_FragColor = linearToOutputTexel(sRGBTransferEOTF(gl_FragColor)); }`

// 流線體：扁的、兩頭收細，沿路慢慢扭轉
function ribbon(points, wide, thick, twist, nu = 150, nv = 18) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => V(...p)), false, 'centripetal'), pos = [], nor = [], uv = [], ix = [], t = V(), a = V(), b = V(), n = V(), up = V(0, 1, 0.2)
  for (let i = 0; i <= nu; i++) {
    const s = i / nu, p = c.getPointAt(s), k = Math.pow(Math.sin(Math.PI * (0.04 + 0.92 * s)), 0.55) * (0.72 + 0.28 * Math.sin(s * 7 + twist)), w = twist + s * 2.6
    c.getTangentAt(s, t); a.crossVectors(up, t).normalize(); b.crossVectors(t, a); const A = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)), B = V().crossVectors(t, A)
    for (let j = 0; j <= nv; j++) { const h = j / nv * TAU, x = Math.cos(h), y = Math.sin(h); n.copy(A).multiplyScalar(x / wide).addScaledVector(B, y / thick).normalize(); pos.push(p.x + (A.x * x * wide + B.x * y * thick) * k, p.y + (A.y * x * wide + B.y * y * thick) * k, p.z + (A.z * x * wide + B.z * y * thick) * k); nor.push(n.x, n.y, n.z); uv.push(x * 0.5 * wide, s) }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = i * (nv + 1) + j; ix.push(q, q + 1, q + nv + 1, q + 1, q + nv + 2, q + nv + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g
}
// 四角星：中間鼓、四個尖
function spark(R, T, n = 64) {
  const pos = [0, 0, T, 0, 0, -T], ix = [], rings = 7
  for (const s of [1, -1]) for (let k = 1; k <= rings; k++) for (let i = 0; i < n; i++) { const a = i / n * TAU, u = Math.abs(Math.cos(a)) ** 0.62 + Math.abs(Math.sin(a)) ** 0.62, q = k / rings; pos.push(Math.cos(a) * R * q * u ** (-1 / 0.62), Math.sin(a) * R * q * u ** (-1 / 0.62), s * T * (1 - q ** 1.5)) }
  for (const [h, base] of [[0, 2], [1, 2 + rings * n]]) for (let i = 0; i < n; i++) { const j = (i + 1) % n, f = (a, b, c) => (h ? ix.push(a, c, b) : ix.push(a, b, c)); f(h, base + i, base + j); for (let k = 0; k < rings - 1; k++) { const p = base + k * n; f(p + i, p + n + i, p + j); f(p + j, p + n + i, p + n + j) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g
}

export function* createY2k({ renderer }) {
  const far = new THREE.Scene(), near = new THREE.Scene(), blank = new THREE.Texture(), geos = [], mats = [], own = (g) => (geos.push(g), g)
  const u = { uAspect: { value: 1.78 }, uTime: { value: 0 }, uPtr: { value: new THREE.Vector2() }, uPx: { value: 0.001 }, uTan: { value: 0.249 }, uEye: { value: 9 }, uFloor: { value: WIDE.floor }, uSoft: { value: 0 }, tNear: { value: blank } }
  const sky = quad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: QUAD_VERT, fragmentShader: SKY })); far.add(sky); yield

  // 同一份材質出兩種：本體，和地板上的倒影
  const blur = { value: 0 }, make = (kind, color) => [0, 1].map((mirror) => { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, toneMapped: false, transparent: mirror === 1 || kind === 3, depthWrite: kind !== 3, uniforms: { uColor: { value: new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255)) }, uKind: { value: kind }, uFloor: u.uFloor, uMirror: { value: mirror }, uBlur: blur } }); mats.push(m); return m })
  const M = { chrome: make(0, '#ffffff'), silver: make(1, '#ffffff'), pink: make(2, PINK), aqua: make(2, AQUA), glassA: make(3, '#7fe4ff'), glassP: make(3, '#ff8cc8') }
  const real = new THREE.Group(), glass = new THREE.Group(), pairs = []; near.add(real, glass); glass.matrixAutoUpdate = false
  // 每個零件放兩份：glass 那份上下顛倒，就是倒影
  const part = (geo, [m, mm], parent) => { const o = new THREE.Mesh(geo, m), q = new THREE.Mesh(geo, mm); parent[0].add(o); parent[1].add(q); q.renderOrder = -1; for (const x of [o, q]) x.frustumCulled = false; return o }
  const knot = (parent = [real, glass]) => { const a = new THREE.Group(), b = new THREE.Group(); parent[0].add(a); parent[1].add(b); pairs.push([a, b]); return Object.assign([a, b], { at: a }) }

  const flows = [knot(), knot(), knot()], FLOW = [[0.46, 0.13, 0.5, M.pink], [0.3, 0.085, 1.9, M.silver], [0.13, 0.1, 0.2, M.aqua]], shapes = {}
  for (const [name, L] of [['wide', WIDE], ['tall', TALL]]) { shapes[name] = L.path.map((p, i) => own(ribbon(p, FLOW[i][0] * (name === 'tall' ? 0.85 : 1), FLOW[i][1], FLOW[i][2]))); yield }
  const flow = flows.map((k, i) => { const o = part(shapes.wide[i], FLOW[i][3], k); return [o, k[1].children[0]] })

  // 圓環：一圈鉻、一段桃紅、一圈刻度，加一圈斜躺的軌道，上面有顆小球在跑
  const ring = knot(), inner = knot(ring), tilt = knot(ring), runner = knot(tilt)
  part(own(new THREE.TorusGeometry(2.72, 0.032, 10, 150)), M.chrome, ring); part(own(new THREE.TorusGeometry(2.96, 0.075, 12, 110, 3.7).rotateZ(-0.6)), M.pink, inner); part(own(new THREE.TorusGeometry(2.96, 0.045, 8, 50, 1.5).rotateZ(3.5)), M.silver, inner)
  part(own(new THREE.TorusGeometry(3.55, 0.022, 8, 160)), M.silver, tilt); part(own(new THREE.SphereGeometry(0.13, 28, 18)), M.pink, runner)
  const N = 90, tick = own(new THREE.BoxGeometry(0.022, 0.1, 0.03)), marks = [0, 1].map((i) => { const o = new THREE.InstancedMesh(tick, M.silver[i], N), m = new THREE.Matrix4(); for (let k = 0; k < N; k++) o.setMatrixAt(k, m.makeRotationZ(k / N * TAU).multiply(new THREE.Matrix4().makeTranslation(0, 2.5, 0)).scale(V(1, k % 5 ? 0.7 : 1.7, 1))); o.frustumCulled = false; ring[i].add(o); return o })
  yield
  // 玻璃球：裡面一顆銀星，腰上一圈鉻環；旁邊漂幾個小星和十字
  const globe = own(new THREE.SphereGeometry(1, 48, 32)), belt = own(new THREE.TorusGeometry(1.04, 0.035, 10, 80)), core = own(spark(0.62, 0.2)), plus = own(plusGeo())
  const balls = WIDE.balls.map((_, i) => { const k = knot(), s = knot(k), b = knot(k); part(core, M.chrome, s); part(belt, M.silver, b); const g = part(globe, i % 2 ? M.glassP : M.glassA, k); g.renderOrder = 2; b.at.rotation.set(1.35, 0.25 - i * 0.3, 0); return { k, s } })
  const bits = WIDE.bits.map((_, i) => { const k = knot(); part(i % 2 ? plus : core, i % 2 ? M.silver : i ? M.aqua : M.pink, k); return k })
  yield

  let L = WIDE, cam = null, rich = false, rt = null; const size = new THREE.Vector2()
  const place = (k, x, y, z, s) => { k.at.position.set(x, y, z); if (s) k.at.scale.setScalar(s) }
  return {
    far, near, detail: [1, 1000], textures: [],
    resize(camera) {
      const a = camera.aspect, tall = a < 0.9; cam = camera; L = tall ? TALL : WIDE; u.uAspect.value = a; u.uTan.value = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); u.uEye.value = camera.position.z; u.uFloor.value = L.floor
      flow.forEach((o, i) => { for (const m of o) m.geometry = shapes[tall ? 'tall' : 'wide'][i] })
      glass.matrix.makeTranslation(0, L.floor * 2, 0).scale(V(1, -1, 1)); glass.matrixWorldNeedsUpdate = true
    },
    // 商品照：立體物件改成失焦，退到後面
    setRich(on) { rich = on; u.uSoft.value = on ? 1 : 0; real.visible = !on; glass.visible = !on && glass.userData.on !== false; if (!on) { rt?.dispose(); rt = null; u.tNear.value = blank } },
    setQuality(q) { glass.userData.on = q !== 'low'; glass.visible = !rich && q !== 'low' }, // low 不畫倒影
    grainSize(px) { u.uPx.value = Math.max(0.001, px) },
    update(dt, time, ptr) {
      u.uTime.value = time; u.uPtr.value.copy(ptr)
      const [x, y, z, s] = L.ring; place(ring, x + ptr.x * 0.05, y + ptr.y * 0.04, z, s); ring.at.rotation.set(-0.16 + ptr.y * 0.04, 0.34 + ptr.x * 0.06 + Math.sin(time * 0.21) * 0.05, time * 0.035); inner.at.rotation.z = -time * 0.09
      tilt.at.rotation.set(1.22 + Math.sin(time * 0.3) * 0.03, 0.2, 0); const a = time * 0.38 + 0.9; runner.at.position.set(Math.cos(a) * 3.55, Math.sin(a) * 3.55, 0)
      flows.forEach((k, i) => place(k, ptr.x * 0.03 * (i + 1), Math.sin(time * 0.35 + i * 2) * 0.05 + ptr.y * 0.03, 0))
      balls.forEach(({ k, s: star }, i) => { const [bx, by, bz, r] = L.balls[i]; place(k, bx + ptr.x * 0.08 * r, by + Math.sin(time * 0.5 + i * 1.9) * 0.07, bz, r); k.at.rotation.z = Math.sin(time * 0.3 + i) * 0.1; star.at.rotation.set(0.15, Math.sin(time * 0.45 + i * 2) * 0.8, 0.2 + time * 0.12) })
      bits.forEach((k, i) => { const [bx, by, bz, r, t] = L.bits[i]; place(k, bx + ptr.x * 0.1, by + Math.sin(time * 0.62 + i * 2.3) * 0.06, bz, i % 2 ? r : r * 1.5); k.at.rotation.set(0.25, t + Math.sin(time * 0.5 + i) * 0.5, t) })
      for (const [p, q] of pairs) { q.position.copy(p.position); q.quaternion.copy(p.quaternion); q.scale.copy(p.scale) }
      if (rich && cam) { // 先把立體物件畫成小張，天空那張再拿去糊開
        renderer.getDrawingBufferSize(size); const h = 400, w = Math.max(1, Math.round(h * size.x / size.y)); rt ??= new THREE.WebGLRenderTarget(4, 4, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); if (rt.width !== w) rt.setSize(w, h); u.tNear.value = rt.texture
        const was = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha(); renderer.getClearColor(keep); real.visible = true; blur.value = 1; renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.render(near, cam); renderer.setRenderTarget(was); renderer.setClearColor(keep, alpha); renderer.autoClear = auto; blur.value = 0; real.visible = false
      }
    },
    dispose() { sky.geometry.dispose(); sky.material.dispose(); for (const x of [...geos, ...mats, ...marks]) x.dispose(); rt?.dispose(); blank.dispose() },
  }
}
const keep = new THREE.Color()
// 圓角的小十字
function plusGeo() {
  const s = new THREE.Shape(), a = 0.2, b = 0.8; [[a, b], [a, a], [b, a], [b, -a], [a, -a], [a, -b], [-a, -b], [-a, -a], [-b, -a], [-b, a], [-a, a], [-a, b]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 4 }).translate(0, 0, -0.12)
}

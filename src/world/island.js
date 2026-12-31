// 桃紅海島：天空、會閃的海面（著色器）和右邊有岩石、樹叢、椰子樹的小島（真的幾何）
import * as THREE from 'three'
import { GLSL_VIG } from './post.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { rng, quad, QUAD_VERT, GLSL_OUT, canvas, acquireNoise, releaseNoise, lerp } from './util.js'

const HORIZON = -0.1, HORIZON_TALL = -0.2 // 海平線高度，畫面高度的比例，0 是正中間；直式放低，小島才不會被相機擋住

// 每個部件都變成帶頂點色的三角形，最後合成一個網格
function collector() {
  const pos = [], nor = [], col = [], sway = []
  return {
    tri(a, b, c, n, colors, s = [0, 0, 0]) { [a, b, c].forEach((v, i) => { pos.push(v.x, v.y, v.z); const m = n[i] ?? n[0]; nor.push(m.x, m.y, m.z); const k = colors[i] ?? colors[0]; col.push(k.r, k.g, k.b); sway.push(s[i]) }) },
    build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1)); return g },
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z)

function rock(out, r, x, y, z, w, h) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 7).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, v = V(), s = r() * 50
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = 1 + 0.16 * Math.sin(v.x * 2.3 + s) * Math.cos(v.y * 2.9 + s * 1.7) + 0.08 * Math.sin(v.z * 5.1 + v.x * 4.3 + s) + 0.03 * Math.sin(v.y * 13 + v.x * 9 + s) - 0.09 * Math.max(0, Math.cos(v.x * 5.5 + v.y * 1.4 + s)) ** 8
    p.setXYZ(i, x + v.x * w * k, y + v.y * h * k, z + v.z * w * 0.8 * k)
  }
  g.computeVertexNormals(); const n = g.attributes.normal, ix = g.index.array, base = new THREE.Color().setHSL(0.045 + r() * 0.03, 0.62, 0.63 + r() * 0.07), dark = new THREE.Color('#6a3a3c'), a = [V(), V(), V()], b = [V(), V(), V()]
  for (let i = 0; i < ix.length; i += 3) {
    const c = [0, 1, 2].map((k) => { a[k].fromBufferAttribute(p, ix[i + k]); b[k].fromBufferAttribute(n, ix[i + k]); return base.clone().lerp(dark, Math.min(1, Math.max(0, 0.55 - (a[k].y - y + h * 0.35) / h) + 0.18 * (0.5 + 0.5 * Math.sin(a[k].x * 9 + a[k].y * 4)))) })
    if (Math.max(a[0].y, a[1].y, a[2].y) > -0.2) out.tri(...a, b, c)
  }
  g.dispose()
}
// 圓葉叢貼圖，2x2 四款：暗的圓葉墊底，亮的往左上疊。只存明暗，顏色由頂點給
function* leafAtlas() {
  const c = canvas(512, 512), ctx = c.getContext('2d'), r = rng(8)
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * 256 + 128, oy = (k >> 1) * 256 + 128
    for (let i = 0; i < 230; i++) {
      if (i % 40 === 39) { ctx.getImageData(0, 0, 1, 1); yield } // 讀一點，逼它現在就畫
      const t = i / 230, a = r() * 6.283, R = Math.sqrt(r()) * (100 - t * 26), x = ox + Math.cos(a) * R - t * 9, y = oy + Math.sin(a) * R * 0.86 - t * 15, s = 8 + r() * 8, v = Math.round(95 + 150 * Math.min(1, t * 0.75 + 0.25 * (1 - (y - oy + 100) / 200) + (r() - 0.5) * 0.2))
      const g = ctx.createRadialGradient(x - s * 0.3, y - s * 0.4, 0, x, y, s); g.addColorStop(0, `rgb(${v},${v},${v})`); g.addColorStop(0.75, `rgb(${v * 0.8},${v * 0.8},${v * 0.8})`); g.addColorStop(1, `rgba(${v * 0.75},${v * 0.75},${v * 0.75},0)`)
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, s, s * (0.7 + r() * 0.3), r() * 3, 0, 7); ctx.fill()
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}
// 樹叢：一團團圓葉貼片，由後往前疊；上面受光、下面暗
function bushes(list, r) {
  const cards = [], top = new THREE.Color('#e2ff5e'), mid = new THREE.Color('#7fd648'), low = new THREE.Color('#1f7a42')
  for (const [x, y, z, w, h, n] of list) for (let i = 0; i < n; i++) {
    const a = r() * 6.283, e = Math.acos(1 - r() * 1.1), dx = Math.sin(e) * Math.cos(a), dy = Math.cos(e), dz = Math.abs(Math.sin(e) * Math.sin(a)), k = 0.55 + r() * 0.42
    const lit = Math.min(1, Math.max(0, 0.12 + dy * 0.62 * k - dx * 0.16 + dz * 0.12 + (r() - 0.5) * 0.2))
    cards.push({ x: x + dx * w * k, y: y + dy * h * k, z: z + dz * w * 0.6 * k, s: 0.42 + r() * 0.3, rot: (r() - 0.5) * 0.9, v: Math.floor(r() * 4), c: low.clone().lerp(mid, Math.min(1, lit * 2)).lerp(top, Math.max(0, lit * 2 - 1)) })
  }
  cards.sort((a, b) => a.z - b.z || b.y - a.y)
  const pos = [], uv = [], col = [], sway = [], index = []
  cards.forEach(({ x, y, z, s, rot, v, c }, i) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + (a * Math.cos(rot) - b * Math.sin(rot)) * s, y + (a * Math.sin(rot) + b * Math.cos(rot)) * s, z); uv.push(((v % 2) + 0.5 + a * 0.47) / 2, 1 - ((v >> 1) + 0.5 - b * 0.47) / 2); col.push(c.r, c.g, c.b); sway.push(0.12 + b * 0.08) }
    const o = i * 4; index.push(o, o + 1, o + 2, o, o + 2, o + 3)
  })
  const g = new THREE.BufferGeometry(); g.setIndex(index)
  for (const [k, d, n] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3], ['aSway', sway, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, n))
  return g
}
function palm(out, r, x, y, z, h, lean) {
  const bark = new THREE.Color('#b08a5c'), shade = new THREE.Color('#5c4028'), N = 9, at = (t) => V(x + lean * h * t * t, y + h * t, z)
  for (let i = 0; i < N; i++) for (let k = 0; k < 5; k++) {
    const a0 = (k / 5) * Math.PI * 2, a1 = ((k + 1) / 5) * Math.PI * 2, w0 = h * lerp(0.03, 0.016, i / N), w1 = h * lerp(0.03, 0.016, (i + 1) / N), A = at(i / N), B = at((i + 1) / N)
    const d0 = V(Math.cos(a0), 0, Math.sin(a0)), d1 = V(Math.cos(a1), 0, Math.sin(a1)), p = [A.clone().addScaledVector(d0, w0 * 1.15), A.clone().addScaledVector(d1, w0 * 1.15), B.clone().addScaledVector(d1, w1), B.clone().addScaledVector(d0, w1)]
    const s0 = (i / N) ** 2 * 0.35, s1 = ((i + 1) / N) ** 2 * 0.35
    out.tri(p[0], p[2], p[1], [d0, d1, d1], [shade, bark, shade], [s0, s1, s0]); out.tri(p[0], p[3], p[2], [d0, d0, d1], [shade, bark, bark], [s0, s1, s1])
  }
  const top = at(1), tip = new THREE.Color('#a9d63c'), mid = new THREE.Color('#2f8f26'), deep = new THREE.Color('#0c4a26'), F = 17
  for (let f = 0; f < F; f++) {
    const a = (f / F) * Math.PI * 2 * 2.618 + r() * 0.4, lift = 0.95 - (f / F) * 1.25 + r() * 0.2, L = h * (0.42 + r() * 0.12), dir = V(Math.cos(a), 0, Math.sin(a) * 0.8), side = V(-Math.sin(a), 0, Math.cos(a))
    const rib = (t) => top.clone().addScaledVector(dir, L * t * (1 - 0.12 * t)).add(V(0, L * (lift * t - 1.25 * t * t), 0)), K = 15
    for (let k = 1; k <= K; k++) for (const s of [-1, 1]) {
      const t = k / (K + 0.5), l = L * 0.30 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.13)) + L * 0.02, w = L * 0.030, o = rib(t), f1 = rib(Math.min(1, t + w / L * 1.6))
      const e = o.clone().addScaledVector(side, s * l * 0.72).addScaledVector(dir, l * 0.55).add(V(0, -l * 0.42, 0)), n = V(dir.x * 0.3 * t, 1, 0.55 + dir.z * 0.3).normalize()
      const c = deep.clone().lerp(mid, 0.35 + 0.65 * (lift * 0.5 + 0.5)), sw = 0.35 + t * 0.65
      out.tri(o, f1, e, [n], [c, c, c.clone().lerp(tip, 0.55)], [sw, sw, sw + 0.12])
    }
  }
}

export function* createIsland({ renderer, shared }) {
  const scene = new THREE.Scene(), sea = new THREE.Scene(), noise = acquireNoise(renderer)
  const u = { tNoise: { value: noise }, uAspect: { value: 1.78 }, uTime: { value: 0 }, uPtr: { value: new THREE.Vector2() }, uF: { value: 2 }, uHor: { value: HORIZON }, uIsle: { value: new THREE.Vector2(0.8, 0.3) }, uDot: { value: 0 }, uFine: { value: 1 } }
  const back = quad(new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D tNoise; uniform float uAspect, uTime, uF, uHor; uniform float uDot, uFine; uniform vec2 uPtr, uIsle;
    ${GLSL_OUT}
    vec3 sky(float h){ vec3 c = mix(vec3(.50, .90, .90), vec3(.16, .77, .82), smoothstep(.0, .16, h)); return mix(c, vec3(.0, .65, .74), smoothstep(.12, .62, h)); }
    float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    vec3 glints(vec2 p, float y, vec2 q, float seed){
      // 每一列離海平線的距離等比增加，遠處的列比較擠；每格最多一顆
      float R = 19., row = log(-y + .006) * R + seed * .07, id = floor(row), yr = exp((id + .5 - seed * .07) / R), fx = 22. / sqrt(yr + .012);
      float gx = p.x * fx + h1(vec2(id, seed)) * 9. + sin(uTime * .5 + id) * .12; vec2 cell = vec2(floor(gx), id + seed * 131.);
      float r = h1(cell), r2 = h1(cell + 41.3), r3 = h1(cell + 87.1), near = smoothstep(.0, .42, yr);
      vec2 d = vec2((fract(gx) - .36 - .28 * r2) / fx, (fract(row) - .42 - .16 * r3) * yr / R);
      float clump = smoothstep(.44, .68, texture2D(tNoise, q * .035 + vec2(uTime * .006, uTime * .010)).b * .6 + texture2D(tNoise, q * .11 - uTime * .012).a * .4);
      float zone = .16 + .84 * exp(-pow((p.x - uAspect * .25) / (uAspect * .23), 2.));
      float on = step(r, (.10 + .90 * clump) * zone * mix(.80, .34, near));
      float tw = pow(.5 + .5 * sin(uTime * (1.6 + r2 * 3.2) + r3 * 40.), 2.5), size = max(uDot, mix(.0011, .0030, near) * (.55 + 1.1 * r2 * r2));
      float core = exp(-dot(d / vec2(size * 1.5, size * .75), d / vec2(size * 1.5, size * .75))), halo = .16 * exp(-dot(d, d) / (size * size * 7.));
      vec2 w = min(fract(vec2(gx, row)), 1. - fract(vec2(gx, row))); // 靠近格線就淡出，光暈才不會被切平
      return vec3(1., 1., .96) * on * smoothstep(.0, .22, min(w.x, w.y)) * tw * (core * 1.5 + halo) * smoothstep(.0, .006, -y); }
    void main(){
      vec2 p = (vUv - .5) * vec2(uAspect, 1.) + uPtr * vec2(.006, .004); float y = p.y - uHor; vec3 c;
      if (y > 0.) {
        c = sky(y);
        float w = texture2D(tNoise, vec2(p.x * .32 + uTime * .0012, y * 1.5)).b * .65 + texture2D(tNoise, vec2(p.x * .9 + uTime * .002, y * 3.6 + .4)).b * .35;
        c = mix(c, vec3(.80, .97, .96), smoothstep(.52, .80, w) * .42 * smoothstep(.0, .06, y) * smoothstep(.62, .2, y));
        // 遠山：左邊一座、右邊小島後面一座
        float e = uAspect * .5, n = texture2D(tNoise, vec2(p.x * 1.1, .37)).b, m = texture2D(tNoise, vec2(p.x * 5., .71)).a;
        float h1 = .050 * smoothstep(-e + .46, -e + .02, p.x) * (.45 + n) + .004 * m, h2 = .075 * smoothstep(e - .52, e - .1, p.x) * (.5 + n) + .004 * m;
        float g = texture2D(tNoise, p * vec2(5., 9.)).b;
        c = mix(c, mix(vec3(.13, .58, .60), vec3(.24, .72, .62), g), smoothstep(.0018, -.0018, y - h2) * step(e - .52, p.x) * .9);
        c = mix(c, mix(vec3(.10, .52, .58), vec3(.20, .67, .62), g), smoothstep(.0018, -.0018, y - h1) * step(p.x, -e + .46) * .9);
      } else {
        // 把每個像素投到水面上，用雜訊的斜率當波浪
        float t = 1. / max(-y, .0012); vec2 q = vec2(p.x * t, uF * t) * vec2(1., .78);
        vec4 a = texture2D(tNoise, q * .06 + vec2(uTime * .010, uTime * .022)), b = texture2D(tNoise, q * .15 + vec2(-uTime * .020, uTime * .034)), d = texture2D(tNoise, q * .42 + vec2(uTime * .045, uTime * .050));
        vec2 s = (a.rg - .5) * 1.0 + (b.rg - .5) * .60 + (d.rg - .5) * .26;
        vec3 V = normalize(vec3(p.x, y, -uF)), N = normalize(vec3(-s.x * .75, 1., -s.y * 1.1)), R = reflect(V, N);
        float F = .03 + .97 * pow(1. - clamp(-dot(V, N), 0., 1.), 5.), near = smoothstep(.0, .42, -y);
        vec3 deep = mix(vec3(.03, .63, .71), vec3(.02, .67, .70), near), lit = mix(vec3(.16, .79, .81), vec3(.30, .91, .83), near);
        float wv = smoothstep(-.32, .38, s.y + (a.b - .5) * .7); c = mix(deep, lit, mix(.55, wv, .45 + .55 * smoothstep(.02, .22, -y))); c = mix(c, sky(max(R.y, .02) * .8), clamp(F, 0., 1.) * .5);
        c = mix(c, vec3(.0, .50, .60), smoothstep(.10, .45, -s.y) * .38);
        // 小島倒影
        float x = (p.x + s.x * .05 * (1. + 6. * -y) - uIsle.x) / uIsle.y; c = mix(c, vec3(.04, .40, .36), smoothstep(1., .55, abs(x)) * smoothstep(-.085, -.004, y) * .6);
        // 陽光碎光：一顆一顆的小亮點，靠雜訊分出疏密，越遠越密
        c += glints(p, y, q, 0.); if (uFine > .5) c += glints(p, y, q, 7.);
        c = mix(c, vec3(.55, .92, .90), smoothstep(-.010, .0, y) * .5);
      }
      gl_FragColor = fromScreen(c, 1.);
    }`,
  }))
  back.renderOrder = -1000

  const out = collector(), r = rng(19)
  for (const [x, y, z, w, h] of [[1.6, 0.35, 1.6, 1.9, 1.35], [-0.6, 0.2, 2.0, 1.25, 0.85], [3.9, 0.5, 1.4, 2.1, 1.9], [-2.3, 0.05, 1.6, 0.85, 0.5], [0.5, 0.1, 2.9, 0.75, 0.5], [-3.4, 0, 1.2, 0.5, 0.26], [2.7, 0.15, 3.0, 0.9, 0.7]]) { rock(out, r, x, y, z, w, h); yield }
  for (const [x, y, z, h, lean] of [[-2.5, 0.4, 0.2, 2.6, -0.16], [-1.0, 0.9, -0.3, 2.9, -0.1], [0.2, 1.4, 0.4, 2.3, 0.2], [1.5, 2.0, -0.2, 2.7, -0.14], [2.7, 2.5, 0.3, 2.3, 0.1], [3.9, 2.6, -0.2, 2.9, -0.2]]) { palm(out, r, x, y, z, h, lean); yield }
  const sway = { value: 0 }, leaves = yield* leafAtlas()
  // 遠景空氣感：整座島往天空的顏色靠，越靠近水面霧越多；岩石用雜訊加斑駁和裂紋
  const dress = (mat, rocky) => {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared); s.uniforms.uSway = sway; s.uniforms.tNoise = u.tNoise
      s.vertexShader = 'attribute float aSway; uniform float uSway; varying vec3 vAt; varying vec4 vClip;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vClip = gl_Position;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt = position; transformed.x += aSway * (sin(uSway * 1.3 + position.x * .7) * .16 + sin(uSway * 3.1 + position.x * 2.3) * .05); transformed.y += aSway * sin(uSway * 1.9 + position.x * 1.9) * .06;')
      s.fragmentShader = `varying vec3 vAt; varying vec4 vClip; uniform sampler2D tNoise; ${GLSL_VIG}\n` + s.fragmentShader
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = grain(gl_FragColor.rgb * corner(vClip.xy / vClip.w * .5 + .5));')
        // 葉子背面也用同一個法線，才不會一半發黑
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', `${rocky ? `float isRock = step(diffuseColor.g, diffuseColor.r);
          float g1 = texture2D(tNoise, vAt.xy * vec2(.34, .42) + vAt.z * .13).b, g2 = texture2D(tNoise, vAt.xy * vec2(1.3, 1.7) + vAt.z * .4).a, cr = abs(texture2D(tNoise, vAt.xy * vec2(.22, .10) + vAt.z * .07 + .3).b - .5);
          outgoingLight *= mix(vec3(1.), vec3(1.06, 1., .94) * (.68 + .52 * g1 + .34 * g2) * mix(.66, 1., smoothstep(.0, .035, cr)), isRock);
          outgoingLight *= mix(1., mix(.5, 1., smoothstep(.02, .34, vAt.y + g2 * .14)), isRock);` : ''}
          outgoingLight = mix(outgoingLight, vec3(.24, .74, .76), .15 + .13 * smoothstep(3.5, .0, vAt.y));
          #include <opaque_fragment>`)
    }
    return mat
  }
  const mat = dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }), true)
  const bushMat = dress(new THREE.MeshBasicMaterial({ vertexColors: true, map: leaves, transparent: true, depthWrite: false, toneMapped: false }), false)
  const isle = new THREE.Mesh(out.build(), mat); isle.frustumCulled = false
  const bush = new THREE.Mesh(bushes([[-1.2, 0.35, 0.4, 1.4, 0.9, 60], [0.6, 0.8, 0.0, 1.7, 1.4, 100], [2.6, 1.3, -0.4, 2.0, 1.8, 130], [4.9, 1.9, -0.6, 2.2, 2.2, 150], [0.4, 1.0, 1.0, 0.8, 0.7, 34], [3.0, 1.7, 0.8, 1.1, 0.8, 46]], r), bushMat); bush.frustumCulled = false; isle.add(bush)
  const sun = new THREE.DirectionalLight('#fff0d0', 3.0), hemi = new THREE.HemisphereLight('#dff8ff', '#3a7f78', 0.95); sun.position.set(-3, 5, 5)
  sea.add(back); scene.add(isle, sun, hemi)
  const Z = -34; let unit = 1, base = V()
  return {
    far: sea, near: scene, detail: [1, 1100], textures: [leaves],
    grainSize(d) { u.uDot.value = d }, setQuality(q) { u.uFine.value = q === 'low' ? 0 : 1 },
    resize(camera) {
      const a = camera.aspect, tall = a < 0.9, hor = tall ? HORIZON_TALL : HORIZON; u.uAspect.value = a; u.uHor.value = hor; u.uF.value = 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); unit = (camera.position.z - Z) / u.uF.value
      const k = (tall ? 0.030 : 0.050) * unit; isle.scale.setScalar(k); base.set((a / 2 - (tall ? 0.1 : 0.2)) * unit, hor * unit - 0.02 * k, Z)
      u.uIsle.value.set(a / 2 - (tall ? 0.06 : 0.1), tall ? 0.17 : 0.32)
    },
    update(dt, time, ptr) { u.uTime.value = time; sway.value = time; u.uPtr.value.copy(ptr); isle.position.set(base.x - ptr.x * 0.010 * unit, base.y - ptr.y * 0.004 * unit, Z) },
    dispose() { back.geometry.dispose(); back.material.dispose(); isle.geometry.dispose(); mat.dispose(); bush.geometry.dispose(); bushMat.dispose(); leaves.dispose(); sun.dispose(); hemi.dispose(); releaseNoise() },
  }
}

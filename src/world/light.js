// 光和反射環境。相機、植物的亮面塑膠和金屬都靠這裡的形狀反光。
import * as THREE from 'three'
import { canvas, rng, lerp, drained } from './util.js'
import { branch, palm } from './draw.js'
import { job } from './jobs.js'

const W = 1024, H = 512
const SHADOW = { high: 1024, mid: 768, low: 512 }
// az：0 是觀眾背後（相機正面對著的方向），正值往觀眾右手邊；el：仰角。單位都是度
const X = (az) => ((((0.75 - az / 360) % 1) + 1) % 1) * W
const Y = (el) => (0.5 - el / 180) * H

// 主光、補光、輪廓光。方向都是從原點看出去的位置
export const LIGHTS = {
  orchard: { sun: '#fff3de', sunI: 2.35, pos: [-3.6, 5.6, 6.6], rim: '#ffb347', rimI: 1.5, rimPos: [5, 3, -4], sky: '#fff0d0', ground: '#ff8a00', hemi: 0.3, env: 0.78, sat: 0.8 },
  island: { sun: '#fffaf0', sunI: 2.35, pos: [-3.2, 6.0, 6.2], rim: '#8ff4ff', rimI: 1.6, rimPos: [5, 3.5, -4], sky: '#f0fcff', ground: '#8fd6d2', hemi: 0.3, env: 0.74, sat: 0.42 },
  sunset: { sun: '#fff6e6', sunI: 2.35, pos: [-3.8, 5.0, 6.4], rim: '#ff4fa8', rimI: 2.4, rimPos: [5, 2.5, -4], sky: '#fff2ee', ground: '#ff9a8a', hemi: 0.32, env: 0.74, sat: 0.42 },
  y2k: { sun: '#ffffff', sunI: 2.35, pos: [-3.6, 5.6, 6.4], rim: '#5fe0ff', rimI: 2.6, rimPos: [5, 3, -4], sky: '#eaf0ff', ground: '#ff8ad6', hemi: 0.34, env: 0.84, sat: 0.72 },
}

function gradient(ctx, stops) { const g = ctx.createLinearGradient(0, 0, 0, H); for (const [el, c] of stops) g.addColorStop((90 - el) / 180, c); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H) }
// 柔光箱：純白的地方之後會放大成很亮的光
function box(ctx, az0, az1, el0, el1, soft = 6, color = '#fff') {
  const x = X(az1), w = ((az1 - az0) / 360) * W, y = Y(el1), h = Y(el0) - y
  for (const dx of [0, -W]) { ctx.save(); ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = soft; ctx.beginPath(); ctx.roundRect(x + dx, y, w, h, 5); ctx.fill(); ctx.restore() }
}
function panes(ctx, az0, az1, el0, el1, cols, rows, frame) {
  box(ctx, az0, az1, el0, el1, 10)
  const x = X(az1), w = ((az1 - az0) / 360) * W, y = Y(el1), h = Y(el0) - y
  ctx.fillStyle = frame
  for (let i = 1; i < cols; i++) ctx.fillRect(x + (w * i) / cols - 2.5, y - 1, 5, h + 2)
  for (let i = 1; i < rows; i++) ctx.fillRect(x - 1, y + (h * i) / rows - 2.5, w + 2, 5)
}
function cloud(ctx, r, az, el, size, colors) {
  for (let i = 0; i < 26; i++) {
    const t = r(), a = X(az) + (r() - 0.5) * size * 2.6, b = Y(el) - r() * size * 0.5 * (1 - Math.abs(a - X(az)) / (size * 1.5)), R = size * (0.18 + r() * 0.2)
    const g = ctx.createRadialGradient(a - R * 0.2, b - R * 0.4, 0, a, b, R); g.addColorStop(0, colors[0]); g.addColorStop(0.7, colors[1]); g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.globalAlpha = 0.5 + 0.5 * t; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a, b, R, 0, 7); ctx.fill()
  }
  ctx.globalAlpha = 1
}

const PAINT = {
  * orchard(ctx, r) {
    gradient(ctx, [[90, '#fff0cc'], [55, '#ffd06a'], [18, '#ffa92a'], [0, '#f08a0c'], [-14, '#a34a02'], [-45, '#d86f05'], [-90, '#8a3c00']])
    box(ctx, 96, 140, -30, 50, 24, '#5a2604'); box(ctx, -150, -112, -25, 40, 24, '#6b2d05') // 深色板，金屬才有明暗對比
    panes(ctx, -66, -18, 14, 62, 3, 2, '#8a4a0c')
    box(ctx, 44, 58, -8, 58, 8); box(ctx, 160, 172, -5, 60, 8); box(ctx, -180, -176, -5, 60, 8)
    yield
    const o = { leafLen: 46, leafWid: 20, fill: '#7a4a06', stem: '#5e3504', steps: 7 }
    branch(ctx, r, X(-76), Y(66), 0.4 + Math.PI * 0.75, 120, o); branch(ctx, r, X(-8), Y(70), Math.PI * 0.6, 95, o)
  },
  * island(ctx, r) {
    gradient(ctx, [[90, '#0b74d8'], [45, '#25a9ec'], [12, '#9fe9f6'], [1, '#e2fbfb'], [0, '#0a8f9c'], [-12, '#0a6f80'], [-40, '#17b7b4'], [-90, '#067684']])
    cloud(ctx, r, -100, 16, 62, ['#f6fbff', '#d3eef8']); cloud(ctx, r, 86, 20, 70, ['#f6fbff', '#d3eef8']); cloud(ctx, r, 178, 14, 60, ['#f6fbff', '#d3eef8']); cloud(ctx, r, 16, 30, 40, ['#f6fbff', '#cfeefa'])
    yield; box(ctx, 104, 134, -34, 2, 18, '#04414c')
    panes(ctx, -60, -20, 20, 64, 2, 1, '#2a9bd0'); box(ctx, 46, 58, 4, 58, 8); box(ctx, 160, 170, 0, 58, 8)
    yield; ctx.fillStyle = '#0c5a34'
    for (const [a, b] of [[-92, -36], [30, 100]]) { ctx.beginPath(); ctx.moveTo(X(a), Y(-1)); for (let k = 0; k <= 20; k++) ctx.lineTo(X(lerp(a, b, k / 20)), Y(1 + Math.sin((k / 20) * Math.PI) * 6 + r() * 2.4)); ctx.lineTo(X(b), Y(-1)); ctx.fill() }
    for (const [az, h] of [[-82, 74], [-66, 104], [-46, 66], [40, 58], [66, 92], [84, 70]]) { palm(ctx, r, X(az), Y(2), h, '#0a4a2c'); yield }
  },
  * sunset(ctx, r) {
    gradient(ctx, [[90, '#4a0f8e'], [50, '#9a1aa6'], [22, '#ec3a92'], [6, '#ff7f6e'], [0, '#ffc27a'], [-3, '#e0487c'], [-20, '#7a1c78'], [-50, '#c23a86'], [-90, '#4b1160']])
    cloud(ctx, r, -104, 14, 72, ['#ffd0b0', '#ff7f88']); cloud(ctx, r, 90, 16, 80, ['#ffc4a4', '#f8628e']); cloud(ctx, r, 178, 12, 70, ['#ffb79a', '#f0568c']); cloud(ctx, r, 4, 20, 46, ['#ffd8b8', '#ff8a86'])
    yield; box(ctx, 104, 136, -30, 30, 26, '#3a0c58')
    panes(ctx, -62, -20, 14, 58, 2, 2, '#b0308c'); box(ctx, 44, 57, -6, 56, 8); box(ctx, 160, 171, 0, 56, 8)
  },
}

// 明亮的藍天和粉色地面，幾條乾淨的大燈；暗的地方是丁香紫，果凍和金屬才不會冷硬
PAINT.y2k = function* (ctx) {
  gradient(ctx, [[90, '#4f7dff'], [50, '#58b4ff'], [20, '#a4ecff'], [3, '#f6fdff'], [0, '#ffe6f8'], [-6, '#ff8fd6'], [-35, '#ff7ccb'], [-90, '#c08cff']])
  yield; box(ctx, 96, 140, -30, 46, 30, '#8a5cf0'); box(ctx, -152, -114, -26, 40, 30, '#9a5cf0'); yield
  box(ctx, -68, -18, 14, 62, 14); box(ctx, 40, 56, -10, 60, 10); box(ctx, 158, 172, -5, 60, 10); box(ctx, -180, -174, -5, 60, 10)
}

export function* paintEnvironment(id) {
  const c = canvas(W, H), ctx = c.getContext('2d')
  for (const _ of PAINT[id](ctx, rng(id.length * 97 + 5))) { ctx.getImageData(0, 0, 1, 1); yield } // 讀一點，逼它現在就畫
  ctx.getImageData(0, 0, 1, 1); yield
  return c
}

export function createLight({ renderer, scene }) {
  const pmrem = new THREE.PMREMGenerator(renderer), cache = {}, jobs = {}
  // 三套共用同一個著色器，換主題才不用重新編譯
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, uSat: { value: 1 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    // sat 控制環境色的濃度；純白的部分放大成高亮光源，其餘維持原色
    fragmentShader: `varying vec3 d; uniform sampler2D t; uniform float uSat; void main(){ vec3 n = normalize(d);
      vec3 c = texture2D(t, vec2(atan(n.z, n.x) / 6.2831853 + .5, asin(clamp(n.y, -1., 1.)) / 3.14159265 + .5)).rgb;
      float k = smoothstep(.93, 1., min(c.r, min(c.g, c.b)));
      c = mix(vec3(dot(c, vec3(.3, .5, .2))), c, uSat); // 太濃的環境色會把銀色和黃色機身染髒
      gl_FragColor = vec4(c * 1.05 + k * 9.5, 1.); }`,
  })
  const dome = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat); dome.add(ball)
  function* environment(id) {
    const tex = new THREE.CanvasTexture(yield* paintEnvironment(id)); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter
    renderer.initTexture(tex); yield drained(renderer)
    mat.uniforms.t.value = tex; mat.uniforms.uSat.value = LIGHTS[id].sat
    cache[id] = pmrem.fromScene(dome, 0, 0.1, 50, { size: 256 }); mat.uniforms.t.value = null; tex.dispose(); yield drained(renderer)
    return cache[id].texture
  }
  const prepare = (id) => (jobs[id] ??= job(environment(id)))

  const sun = new THREE.DirectionalLight(), rim = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight()
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 3.5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025
  Object.assign(sun.shadow.camera, { left: -4.2, right: 4.2, top: 3.6, bottom: -3.6, near: 1, far: 20 })
  scene.add(sun, sun.target, rim, hemi)
  const c = new THREE.Color(), v = new THREE.Vector3(), seen = [], now = []; let since = 9
  // k＝1 直接到位，小於 1 往目標靠近
  function blend(id, k) {
    const L = LIGHTS[id]
    sun.color.lerp(c.set(L.sun), k); sun.intensity = lerp(sun.intensity, L.sunI, k); sun.position.lerp(v.set(...L.pos), k)
    rim.color.lerp(c.set(L.rim), k); rim.intensity = lerp(rim.intensity, L.rimI, k); rim.position.lerp(v.set(...L.rimPos), k)
    hemi.color.lerp(c.set(L.sky), k); hemi.groundColor.lerp(c.set(L.ground), k); hemi.intensity = lerp(hemi.intensity, L.hemi, k)
    scene.environmentIntensity = lerp(scene.environmentIntensity, L.env, k)
  }
  return {
    prepare, blend,
    set(id) { scene.environment = prepare(id).finish() },
    // 陰影貼圖要把相機和花整個再畫一遍：靜靜漂浮時每秒更新約 30 次就夠；轉動或換大小時每張都更新
    shadow(dt) {
      since += dt; let move = 0, n = 0
      for (const o of scene.children) { if (!o.isGroup || o.userData.still) continue; const e = o.matrixWorld.elements; for (let i = 0; i < 15; i++) { move = Math.max(move, Math.abs(e[i] - (seen[n] ?? 99))); now[n++] = e[i] } }
      if (n !== seen.length || move > 0.004) since = 9
      if (since < 0.024) return
      since = 0; seen.length = n; for (let i = 0; i < n; i++) seen[i] = now[i]
      renderer.shadowMap.needsUpdate = true
    },
    setQuality(q) { const s = SHADOW[q]; if (sun.shadow.mapSize.x === s) return; sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; since = 9 },
    dispose() { for (const k in cache) cache[k].dispose(); ball.geometry.dispose(); mat.dispose(); pmrem.dispose(); sun.dispose(); rim.dispose(); hemi.dispose(); scene.remove(sun, sun.target, rim, hemi); scene.environment = null },
  }
}

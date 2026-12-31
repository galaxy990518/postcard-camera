// 固定種子亂數、可無縫重複的雜訊貼圖、共用的 GLSL
import * as THREE from 'three'

export function rng(seed) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const lerp = (a, b, t) => a + (b - a) * t

// 可無縫重複的 fbm，回傳 size*size 的 Float32Array，約 0～1
export function tileNoise(size, cells, octaves, seed) {
  const out = new Float32Array(size * size)
  let amp = 1, sum = 0
  for (let o = 0; o < octaves; o++) {
    const n = cells << o, r = rng(seed + o * 101), g = new Float32Array(n * n * 2)
    for (let i = 0; i < n * n; i++) { const t = r() * Math.PI * 2; g[i * 2] = Math.cos(t); g[i * 2 + 1] = Math.sin(t) }
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * n, iy = Math.floor(fy), v = fy - iy, sv = v * v * v * (v * (v * 6 - 15) + 10)
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n, ix = Math.floor(fx), u = fx - ix, su = u * u * u * (u * (u * 6 - 15) + 10)
        const d = (cx, cy, dx, dy) => { const k = ((cy % n) * n + (cx % n)) * 2; return g[k] * dx + g[k + 1] * dy }
        const a = d(ix, iy, u, v), b = d(ix + 1, iy, u - 1, v), c = d(ix, iy + 1, u, v - 1), e = d(ix + 1, iy + 1, u - 1, v - 1)
        out[y * size + x] += amp * lerp(lerp(a, b, su), lerp(c, e, su), sv)
      }
    }
    sum += amp; amp *= 0.5
  }
  for (let i = 0; i < out.length; i++) out[i] = clamp(0.5 + (out[i] / sum) * 1.1)
  return out
}

// RG＝波浪斜率，B＝高度，A＝另一張細雜訊。水面和雲都用它
let noiseTex = null, noiseUsers = 0
export function acquireNoise(renderer) {
  noiseUsers++
  if (noiseTex) return noiseTex
  const S = 256, h = tileNoise(S, 6, 4, 11), f = tileNoise(S, 16, 3, 77), px = new Uint8Array(S * S * 4)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, at = (X, Y) => h[((Y + S) % S) * S + ((X + S) % S)]
    px[i * 4] = clamp(0.5 + (at(x + 1, y) - at(x - 1, y)) * 5) * 255
    px[i * 4 + 1] = clamp(0.5 + (at(x, y + 1) - at(x, y - 1)) * 5) * 255
    px[i * 4 + 2] = h[i] * 255; px[i * 4 + 3] = f[i] * 255
  }
  noiseTex = new THREE.DataTexture(px, S, S)
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping
  noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter
  noiseTex.generateMipmaps = true; noiseTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); noiseTex.needsUpdate = true
  return noiseTex
}
export function releaseNoise() { if (--noiseUsers <= 0 && noiseTex) { noiseTex.dispose(); noiseTex = null; noiseUsers = 0 } }

// 背景直接用「螢幕上看到的顏色」調色，存進 backdrop.js 的暫存圖，再原樣貼上畫面，所以不受色調映射影響
export const GLSL_OUT = /* glsl */`
vec4 fromScreen(vec3 c, float a) { return vec4(clamp(c, 0., 1.), a); }
`
export const QUAD_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.); }`

export function quad(material) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  m.frustumCulled = false; m.renderOrder = -1000
  return m
}

// 先請顯示卡在背後編譯，回傳的 Promise 完成後第一次畫才不會頓；target 要和真正畫的時候一樣
export function compile(renderer, scene, camera, target = null) {
  const was = renderer.getRenderTarget(); renderer.setRenderTarget(target)
  const p = renderer.compileAsync(scene, camera).catch(() => {}); renderer.setRenderTarget(was)
  return p.then(() => drained(renderer))
}
// 等顯示卡把前面的事做完。沒等就接著問它事情，程式會整個停住
export function drained(renderer) {
  const gl = renderer.getContext(), sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush()
  return new Promise((ok) => { let n = 0; const look = () => { if (!sync || gl.isContextLost() || ++n > 400 || gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(sync); ok() } else setTimeout(look, 8) }; setTimeout(look, 8) })
}

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c } // 不用顯示卡畫 2D，有些顯示卡會漏畫橢圓

// Safari 沒有 ctx.filter，所以自己做模糊（方框模糊三次，含透明度）
export function* blurCanvas(c, radius) {
  const ctx = c.getContext('2d', { willReadFrequently: true }), { width: w, height: h } = c, img = ctx.getImageData(0, 0, w, h)
  let a = new Float32Array(w * h * 4), b = new Float32Array(w * h * 4)
  for (let i = 0; i < w * h; i++) { const k = i * 4, al = img.data[k + 3] / 255; a[k] = img.data[k] * al; a[k + 1] = img.data[k + 1] * al; a[k + 2] = img.data[k + 2] * al; a[k + 3] = al }
  const pass = function* (s, d, n, m, sn, sm, r) { // 沿一個方向滑動平均
    const inv = 1 / (2 * r + 1)
    for (let j = 0; j < m; j++) { if (j % 64 === 63) yield; for (let ch = 0; ch < 4; ch++) {
      let acc = 0; const base = j * sm * 4 + ch
      for (let i = -r; i <= r; i++) if (i >= 0 && i < n) acc += s[base + i * sn * 4]
      for (let i = 0; i < n; i++) {
        d[base + i * sn * 4] = acc * inv
        if (i + r + 1 < n) acc += s[base + (i + r + 1) * sn * 4]
        if (i - r >= 0) acc -= s[base + (i - r) * sn * 4]
      }
    } }
  }
  const r = Math.max(1, Math.round(radius / 2))
  for (let k = 0; k < 3; k++) { yield* pass(a, b, w, h, 1, w, r); yield* pass(b, a, h, w, w, 1, r) }
  for (let i = 0; i < w * h; i++) { const k = i * 4, al = a[k + 3]; if (al > 1e-4) { img.data[k] = a[k] / al; img.data[k + 1] = a[k + 1] / al; img.data[k + 2] = a[k + 2] / al } img.data[k + 3] = al * 255 }
  ctx.putImageData(img, 0, 0)
  return c
}

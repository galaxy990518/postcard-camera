// Y2K 相機的材質和平面圖樣：銀色金屬漆、桃紅透明窗、窗裡的電路板、細線印刷。
// 語言跟丙「銀粉辣妹機」同一套（參考 src/phone/models/c-look.js、c-art.js），全部自己畫，沒有真的品牌
import * as THREE from 'three'

const c = (hex) => `vec3(${new THREE.Color(hex).toArray().map((x) => x.toFixed(4)).join(',')})`
const P = (o) => new THREE.MeshPhysicalMaterial(o)

// 銀漆：細顆粒、霧面，分件線是細黑溝；接縫另一側是偏粉的銀。用的幾何要帶 occ
export function silver(kind) {
  const m = P({ color: '#ffffff', metalness: 0.92, roughness: kind === 'cap' ? 0.3 : 0.36, clearcoat: 0.6, clearcoatRoughness: 0.12 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uKind = { value: kind === 'cap' ? 1 : 0 }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float occ; varying float vOcc; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vOcc = occ;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; varying float vOcc; uniform float uKind;
      vec3 h3( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ) - .5; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      // 正面：右側一道弧線切出粉銀那一片，鏡頭外面再繞一圈；背面和側面：沿著下緣一道
      float sd = 9., pinkSide = 0.;
      if ( uKind < .5 ) {
        if ( vP.z > .1 ) { float a = length( vP.xy - vec2( 3.1, -.1 ) ) - 1.86; pinkSide = smoothstep( .004, -.004, a ); sd = a; float ring = length( vP.xy - vec2( .2, -.04 ) ) - 1.045; if ( abs( ring ) < abs( sd ) && vP.x < 1.2 ) sd = ring; }
        else { float a = vP.y + .86 - .05 * vP.x * vP.x; pinkSide = smoothstep( .004, -.004, a ); sd = a; }
      }
      float line = 1. - smoothstep( .0045, .0105, abs( sd ) ), edge = clamp( sd / .014, -1., 1. ) * ( 1. - smoothstep( .009, .024, abs( sd ) ) );
      vec2 gs = vec2( dFdx( sd ), dFdy( sd ) ); normal = normalize( normal - vec3( gs / max( length( gs ), 1e-5 ), 0. ) * edge * .55 );
      vec3 cell = floor( vP * 250. ); float fine = 1. - smoothstep( .6, 1.7, length( fwidth( vP ) ) * 250. );
      normal = normalize( normal + h3( cell ) * .2 * fine );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // 握把那一塊現在是透明窗，不要留下握把的接觸陰影
      float ao = vP.x < -.75 && vP.z > .25 && vP.y < .86 ? mix( .68, 1., smoothstep( -1.25, .35, vP.y ) ) : vOcc; // 跟握把外面同一個由下往上的漸層
      // 鼓起的亮暗：上緣一道亮、中下段一道弧形的暗帶
      float swell = vP.y - .22 * vP.x + .1 * vP.x * vP.x, tone = .9 + .16 * smoothstep( .0, 1.15, vP.y ) - .2 * exp( - pow( ( swell + .42 ) / .34, 2. ) ) + .06 * exp( - pow( ( swell + .98 ) / .16, 2. ) );
      diffuseColor.rgb = mix( uKind > .5 ? ${c('#f1eff8')} : ${c('#e6e4ee')}, ${c('#f6cadd')}, pinkSide );
      diffuseColor.rgb *= tone * ( 1. + h3( cell + 5. ).x * .34 * fine ) * ( 1. - .9 * line ) * mix( .35, 1., ao );
      totalEmissiveRadiance += diffuseColor.rgb * .05 + vec3( 1., .93, .97 ) * step( .486, h3( cell + 9. ).y ) * .45 * fine * ao;`)
  }
  m.customProgramCacheKey = () => 'camera-y2k-silver'
  return m
}

// —— 透明窗：視線折進去，先過一層直條紋、再看到底下的電路板。uv 是機身的 x、y，aS 是離中心多遠 0～1 ——
export function windowMat(env, board, area) {
  return new THREE.ShaderMaterial({
    uniforms: { envMap: { value: env }, uBoard: { value: board } }, defines: { ENV_LOD: `${Math.max(1, (env.mipmaps?.length ?? 6) - 1)}.` },
    vertexShader: `varying vec3 vL, vN, vCam; varying float vS; varying vec2 vXY; attribute float aS; varying mat3 vR;
      void main() { mat4 M = modelMatrix; float s = length( M[0].xyz ); vR = mat3( M ) / s; vCam = transpose( vR ) * ( cameraPosition - M[3].xyz ) / s; vL = position; vN = normal; vS = aS; vXY = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`,
    fragmentShader: `varying vec3 vL, vN, vCam; varying float vS; varying vec2 vXY; varying mat3 vR; uniform samplerCube envMap; uniform sampler2D uBoard;
      vec3 env( vec3 d, float r ) { return textureLod( envMap, normalize( vR * d ), ENV_LOD * r * ( 2. - r ) ).rgb; }
      void main() {
        vec3 rd = normalize( vL - vCam ), n = normalize( vN ), d = refract( rd, n, 1. / 1.42 ); float nv = clamp( - dot( n, rd ), 0., 1. ); vec2 slip = d.xy / max( - d.z, .25 );
        vec2 a = vXY + slip * .05, b = vXY + slip * .17;
        vec3 board = texture2D( uBoard, ( b - vec2( ${area[0].toFixed(3)}, ${area[1].toFixed(3)} ) ) / vec2( ${area[2].toFixed(3)}, ${area[3].toFixed(3)} ) ).rgb;
        float fold = a.x * 120.; float rib = cos( fold ), soft = 1. - smoothstep( .6, 2.4, fwidth( fold ) );
        vec3 dye = - log( ${c('#ff2a8f')} + .012 ); float path = 1. / max( - d.z, .35 );
        vec3 col = board * ( .92 + .16 * rib * soft ) * exp( - dye * .6 * path ) * 1.2;
        float wall = smoothstep( .84, 1., vS ); col = mix( col, ${c('#ff1583')} * 1.1, wall * .8 ); col += ${c('#ff64b4')} * pow( wall, 3. ) * .5;
        col += ${c('#ff2a92')} * .12 * ( 1. - nv );
        float F = .07 + .93 * pow( 1. - nv, 5. ); col = col * ( 1. - F ) + env( reflect( rd, n ), .015 ) * F * 1.3;
        gl_FragColor = vec4( col, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

export const printMat = (map) => new THREE.MeshStandardMaterial({ map, color: '#b4b4bc', envMapIntensity: 0.3, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })

// —— 圖樣。座標用機身單位（y 往上），area = [左, 下, 寬, 高] ——
const TAU = Math.PI * 2, PINK = '#e8127e', INK = '#4a4458'
function sheet([x0, y0, w, h], W, H) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d', { willReadFrequently: true }); g.setTransform(W / w, 0, 0, -H / h, -x0 * W / w, H + y0 * H / h); g.lineCap = g.lineJoin = 'round'; return [cv, g]
}
const texture = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
function text(g, s, x, y, size, { color = INK, font = '700', align = 'center', gap = 0 } = {}) {
  g.save(); g.translate(x, y); g.scale(size / 100, -size / 100); g.font = `${font} 100px "Helvetica Neue", Arial, "Liberation Sans", sans-serif`; g.letterSpacing = gap + 'px'; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, 0, 0); g.restore()
}
const cross = (g, x, y, r) => { g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke() }
const ring = (g, x, y, r, a = 0, b = TAU) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke() }
function butterfly(g, x, y, s, turn, color, w) {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(s, s); g.strokeStyle = g.fillStyle = color; g.lineWidth = w / s
  for (const k of [1, -1]) {
    g.save(); g.scale(k, 1)
    for (const d of ['M0.03 0.04 C0.16 0.42 0.52 0.86 0.86 0.78 C1.1 0.7 1 0.3 0.74 0.12 C0.5 -0.02 0.22 0 0.03 0.0', 'M0.03 -0.04 C0.3 -0.04 0.62 -0.12 0.68 -0.36 C0.72 -0.6 0.5 -0.78 0.36 -0.66 C0.2 -0.54 0.08 -0.3 0.03 -0.1', 'M0.22 0.16 C0.38 0.42 0.6 0.62 0.78 0.6 C0.9 0.56 0.84 0.36 0.66 0.24 C0.52 0.14 0.36 0.12 0.22 0.16', 'M0.02 0.16 C0.04 0.34 0.12 0.48 0.24 0.56']) g.stroke(new Path2D(d))
    g.beginPath(); g.arc(0.25, 0.575, 0.035, 0, TAU); g.fill(); g.restore()
  }
  g.beginPath(); g.ellipse(0, -0.05, 0.04, 0.27, 0, 0, TAU); g.fill(); g.restore()
}
const dimple = (g, x, y, r) => { g.fillStyle = '#1c1424'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = r * 0.3; g.beginPath(); g.arc(x, y, r * 1.1, Math.PI * 1.1, Math.PI * 1.9); g.stroke() }

export const FRONT = [1.16, -1.14, 0.8, 1.74]
export function frontPrint() {
  const [cv, g] = sheet(FRONT, 512, 1114)
  butterfly(g, 1.59, -0.36, 0.2, -0.22, PINK, 0.012)
  g.strokeStyle = PINK; g.lineWidth = 0.006; ring(g, 1.59, -0.36, 0.255, 0.4, 2.1); ring(g, 1.59, -0.36, 0.255, 3.5, 5.6)
  g.strokeStyle = INK; g.lineWidth = 0.005; ring(g, 1.59, -0.36, 0.28, 4.9, 6.6); for (let i = 0; i < 12; i++) { const a = 4.9 + i * 0.154; g.beginPath(); g.moveTo(1.59 + Math.cos(a) * 0.28, -0.36 + Math.sin(a) * 0.28); g.lineTo(1.59 + Math.cos(a) * 0.3, -0.36 + Math.sin(a) * 0.3); g.stroke() }
  text(g, 'pocket camera', 1.6, 0.26, 0.066, { font: 'italic 700', gap: 3 }); text(g, 'digital / 2001', 1.6, 0.17, 0.052, { color: PINK, gap: 6 })
  g.beginPath(); g.moveTo(1.33, 0.1); g.lineTo(1.87, 0.1); g.stroke()
  cross(g, 1.33, 0.42, 0.028); cross(g, 1.86, -0.72, 0.028)
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) dimple(g, 1.47 + i * 0.072 + r * 0.036, -0.75 - r * 0.068, 0.021)
  text(g, '3.2 MEGA PIXELS', 1.75, -1.02, 0.038, { gap: 2 })
  return texture(cv)
}
export const BACK = [-1.96, -1.12, 0.86, 0.7] // 背面看過去的座標（x 已經鏡射回來）
export function backPrint() {
  const [cv, g] = sheet([1.1, -1.12, 0.86, 0.7], 512, 416)
  g.strokeStyle = PINK; g.lineWidth = 0.008; ring(g, 1.49, -0.72, 0.17, 0.5, 2.6); ring(g, 1.49, -0.72, 0.17, 3.7, 5.8)
  text(g, 'type C', 1.49, -0.69, 0.085, { color: PINK, font: 'italic 700', gap: 4 }); text(g, 'digital / 2001', 1.49, -0.79, 0.048, { gap: 4 })
  cross(g, 1.2, -0.95, 0.028); cross(g, 1.78, -0.5, 0.028); g.strokeStyle = INK; g.lineWidth = 0.006; g.beginPath(); g.moveTo(1.3, -0.95); g.lineTo(1.72, -0.95); g.stroke()
  return texture(cv)
}

// 透明窗裡面：電路板、晶片、螺絲柱、排線
export const INSIDE = [-2.15, -1.3, 1.5, 2.2]
export function inside() {
  const [cv, g] = sheet(INSIDE, 682, 1000); let seed = 5; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  g.fillStyle = '#b9b2bd'; g.fillRect(-3, -2, 3, 4)
  g.strokeStyle = '#efe9f1'; g.lineWidth = 0.01; for (let i = 0; i < 44; i++) { let x = -2.05 + R() * 1.3, y = -1.1 + R() * 1.9; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { const d = Math.floor(R() * 4) * Math.PI / 4 * (R() > 0.5 ? 1 : -1), l = 0.06 + R() * 0.2; x += Math.cos(d) * l; y += Math.sin(d) * l; g.lineTo(x, y) } g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 0.018, 0, TAU); g.fill() }
  for (let i = 0; i < 7; i++) { g.strokeStyle = i % 2 ? '#6a5a70' : '#d8cfdc'; g.lineWidth = 0.016; g.beginPath(); g.moveTo(-1.62 + i * 0.03, -0.36); g.bezierCurveTo(-1.62 + i * 0.03, -0.62, -1.4 + i * 0.03, -0.5, -1.42 + i * 0.03, -0.82); g.stroke() }
  for (const [x, y, w, h] of [[-1.44, 0.2, 0.42, 0.34], [-1.16, -0.2, 0.2, 0.16], [-1.72, -0.22, 0.18, 0.3], [-1.48, -0.9, 0.24, 0.12]]) { g.fillStyle = '#f4eff5'; for (let i = 0; i < 9; i++) g.fillRect(x - w / 2 - 0.035, y - h / 2 + (i + 0.3) * h / 9, w + 0.07, h / 9 * 0.45); g.fillStyle = '#2e2636'; g.fillRect(x - w / 2, y - h / 2, w, h); g.fillStyle = '#6a6074'; g.fillRect(x - w / 2 + 0.02, y + h / 2 - 0.05, w - 0.04, 0.018); g.fillStyle = '#c8bdd0'; g.beginPath(); g.arc(x - w / 2 + 0.04, y - h / 2 + 0.04, 0.014, 0, TAU); g.fill() }
  for (let i = 0; i < 40; i++) { const x = -2 + R() * 1.2, y = -1.05 + R() * 1.8; g.fillStyle = R() > 0.5 ? '#f8f2e6' : '#54495e'; g.fillRect(x, y, 0.05, 0.026) }
  for (const [x, y] of [[-1.68, 0.5], [-1.13, 0.42], [-1.74, -0.66], [-1.2, -0.45]]) { g.fillStyle = '#453c4e'; g.beginPath(); g.arc(x, y, 0.095, 0, TAU); g.fill(); const k = g.createLinearGradient(x - 0.06, y + 0.06, x + 0.06, y - 0.06); k.addColorStop(0, '#ffffff'); k.addColorStop(1, '#8d8496'); g.fillStyle = k; g.beginPath(); g.arc(x, y, 0.072, 0, TAU); g.fill(); g.strokeStyle = '#2e2636'; g.lineWidth = 0.019; cross(g, x, y, 0.04) }
  text(g, 'VX-3', -1.55, 0.6, 0.1, { color: '#ffffff', gap: 6 })
  return texture(cv)
}

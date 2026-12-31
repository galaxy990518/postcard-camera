// 丙「銀粉辣妹機」的材質、打光、背景：霧面銀漆、桃紅透明窗、鉻、軟膠、半透明鍵帽
import * as THREE from 'three'
import { gel, metal, matte } from '../../y2k/materials.js'
import { KEYMAP, INSIDE } from './c-art.js'

// 外螢幕在窗上的位置（機身單位）；72:48
export const LCD = { x: 0, y: 0.63, a: 0.05, w: 0.78, h: 0.52, r: 0.12 }

const P = (o) => new THREE.MeshPhysicalMaterial(o), withEnv = (m, env, k = 1) => { m.envMap = env; m.envMapIntensity = k; return m }
const c = (hex) => `vec3(${new THREE.Color(hex).toArray().map((x) => x.toFixed(4)).join(',')})`

// 銀漆：細顆粒、霧面；seam 是弧形接縫，兩邊顏色差一點點（冷銀、粉銀）
// tone 是反光的深淺，lift 是不靠反光也看得到的底色（內面轉到暗處才不會變灰）
export function silver(env, kind, { tone = 1, lift = 0 } = {}) {
  const m = withEnv(P({ color: '#ffffff', metalness: 0.92, roughness: 0.36, clearcoat: 0.55, clearcoatRoughness: 0.16 }), env)
  // 各用途的接縫和顏色都用 uniform 帶，共用同一份 shader；分開編譯的話換機會多頓好幾次
  const u = { uKind: { value: { lid: 0, base: 1, plate: 2 }[kind] }, uTone: { value: tone }, uLift: { value: lift / tone }, uPink: { value: new THREE.Color(kind === 'plate' ? '#ffcfe2' : '#fde2ec') } }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; uniform vec3 uPink; uniform float uKind, uTone, uLift; vec3 h3( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ) - .5; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float sd = uKind < .5 ? length( vP.xy - vec2( -.9, 1.35 ) ) - 1.9 : uKind < 1.5 ? ( vP.z + .21 ) * ( abs( vP.x ) + abs( vP.y ) > .5 ? 1. : 9. ) : length( vP.xy - vec2( 0., 2.45 ) ) - 2.25, line = 1. - smoothstep( .004, .0095, abs( sd ) ), edge = clamp( sd / .012, -1., 1. ) * ( 1. - smoothstep( .008, .02, abs( sd ) ) );
      vec2 gs = vec2( dFdx( sd ), dFdy( sd ) ); normal = normalize( normal - vec3( gs / max( length( gs ), 1e-5 ), 0. ) * edge * .55 );       // 接縫兩側的小圓角
      vec3 cell = floor( vP * 340. ); float fine = 1. - smoothstep( .55, 1.6, length( fwidth( vP ) ) * 340. );
      normal = normalize( normal + h3( cell ) * .2 * fine );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      diffuseColor.rgb = mix( ${c('#eceaf2')}, uPink, abs( uKind - 1. ) < .5 ? .16 : smoothstep( -.004, .004, sd ) );
      diffuseColor.rgb *= uTone * ( 1. + h3( cell + 5. ).x * .3 * fine ) * ( 1. - .88 * line );
      totalEmissiveRadiance += diffuseColor.rgb * uLift * smoothstep( -.02, .02, sd ) + diffuseColor.rgb * uLift * .55 * smoothstep( .02, -.02, sd ) + vec3( 1., .93, .97 ) * step( .485, h3( cell + 9. ).y ) * .4 * fine;`)
  }
  m.customProgramCacheKey = () => 'phone-c-silver'
  return m
}
export const chrome = (env) => withEnv(metal('#f3f1fa', 0.07), env, 1.05)
export const rubber = (env, color) => withEnv(matte(color), env, 0.6)
export const acrylic = (env, color, alpha = 0.7, shine = 1) => withEnv(gel(color, { alpha, glow: 0.7, deep: 0.35 }), env, shine)
// 鍵帽：奶白半透明，邊緣透出桃紅背光，字印在上面
export function keyMat(env, map) {
  map.repeat.set(1 / KEYMAP[2], 1 / KEYMAP[3]); map.offset.set(-KEYMAP[0] / KEYMAP[2], -KEYMAP[1] / KEYMAP[3])
  const m = withEnv(P({ map, color: '#f6eff6', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }), env, 0.8)
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat kv = 1. - saturate( dot( normal, normalize( vViewPosition ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1., .12, .42 ), smoothstep( .12, .75, kv ) * .75 ); totalEmissiveRadiance += vec3( 1., .08, .36 ) * smoothstep( .15, .8, kv ) * .42;') }
  return m
}
export const printMat = (map) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.3, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })

const LOCAL = /* glsl */`varying vec3 vL, vN, vCam; varying float vS; varying vec2 vXY; attribute float aS; varying mat3 vR;
void main() { mat4 M = modelMatrix; float s = length( M[0].xyz ); vR = mat3( M ) / s; vCam = transpose( vR ) * ( cameraPosition - M[3].xyz ) / s; vL = position; vN = normal; vS = aS; vXY = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`
const HEAD = /* glsl */`varying vec3 vL, vN, vCam; varying float vS; varying vec2 vXY; varying mat3 vR; uniform samplerCube envMap;
vec3 env( vec3 d, float r ) { return textureLod( envMap, normalize( vR * d ), ENV_LOD * r * ( 2. - r ) ).rgb; }
float rr( vec2 p, vec2 b, float r ) { vec2 q = abs( p ) - b + r; return length( max( q, 0. ) ) + min( max( q.x, q.y ), 0. ) - r; }`
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
const shader = (env, fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: LOCAL, fragmentShader, uniforms: { envMap: { value: env }, ...uniforms }, defines: { ENV_LOD: `${Math.max(1, (env.mipmaps?.length ?? 6) - 1)}.` } })
// 桃紅透明窗：視線折進去，先過一層直條紋、再看到底下的電路板；小螢幕嵌在中間，不染色
export const windowMat = (env, board) => shader(env, `${HEAD}
uniform sampler2D uBoard;
void main() {
  vec3 rd = normalize( vL - vCam ), n = normalize( vN ), d = refract( rd, n, 1. / 1.42 ); float nv = clamp( - dot( n, rd ), 0., 1. ); vec2 slip = d.xy / max( - d.z, .25 );
  vec2 a = vXY + slip * .05, b = vXY + slip * .17, l = vXY + slip * .012;
  vec3 board = texture2D( uBoard, ( b - vec2( ${INSIDE[0].toFixed(3)}, ${INSIDE[1].toFixed(3)} ) ) / vec2( ${INSIDE[2].toFixed(3)}, ${INSIDE[3].toFixed(3)} ) ).rgb;
  float fold = a.x * 150.8; float rib = cos( fold ), soft = 1. - smoothstep( .6, 2.4, fwidth( fold ) );
  vec3 dye = - log( ${c('#ff2a8f')} + .012 ); float path = 1. / max( - d.z, .35 );
  vec3 col = board * ( .92 + .16 * rib * soft ) * exp( - dye * .62 * path ) * 1.15;
  float wall = smoothstep( .84, 1., vS ); col = mix( col, ${c('#ff1583')} * 1.1, wall * .8 ); col += ${c('#ff64b4')} * pow( wall, 3. ) * .5;       // 邊緣厚，聚光
  col += ${c('#ff2a92')} * .1 * ( 1. - nv );
  vec2 q = l - vec2( ${LCD.x.toFixed(3)}, ${LCD.y.toFixed(3)} ); float ct = cos( ${LCD.a.toFixed(3)} ), st = sin( ${LCD.a.toFixed(3)} ); q = mat2( ct, st, - st, ct ) * q; float sd = rr( q, vec2( ${(LCD.w / 2).toFixed(3)}, ${(LCD.h / 2).toFixed(3)} ), ${LCD.r.toFixed(3)} ), px = fwidth( sd );
  col *= mix( .35, 1., smoothstep( .05, .13, sd ) );                                                                                       // 螢幕座投下的陰影
  float seat = smoothstep( px, - px, sd - .062 ); vec3 bez = mix( vec3( .035, .02, .05 ), env( reflect( rd, normalize( n + vec3( normalize( q + 1e-4 ) * ( sd - .045 ) * 26., 0. ) ) ), .12 ) * .9, smoothstep( .014, .024, sd ) ); col = mix( col, bez, seat );
  col += vec3( .1, .85, .8 ) * .16 * exp( - max( sd - .05, 0. ) * 16. ) * ( 1. - seat );                                                  // 底光暈到旁邊的塑膠裡
  float F = .07 + .93 * pow( 1. - nv, 5. ); col = col * ( 1. - F ) + env( reflect( rd, n ), .015 ) * F * 1.25;
  gl_FragColor = vec4( col, 1. );${TAIL}`, { uBoard: { value: board } })
// 螢幕四周的黑亮玻璃
export const bezelMat = (env) => shader(env, `${HEAD}
void main() {
  vec3 rd = normalize( vL - vCam ), n = normalize( vN ); float nv = clamp( - dot( n, rd ), 0., 1. ), F = .04 + .96 * pow( 1. - nv, 5. );
  gl_FragColor = vec4( mix( vec3( .028, .012, .04 ), vec3( .012, .006, .02 ), smoothstep( .8, 1., vS ) ) * ( 1. - F ) + env( reflect( rd, n ), .02 ) * F, 1. );${TAIL}`, {})
// 點陣螢幕：uv 0～1 就是可視範圍；圖用 material.map 換。w、h 是機身單位的大小，r 是圓角，res 是格數
export function lcdMat(env, map, { w, h, r, res, shine = 0.04 }) {
  const m = shader(env, `${HEAD}
uniform sampler2D uMap;
void main() {
  vec3 rd = normalize( vL - vCam ), n = normalize( vN ), d = refract( rd, n, 1. / 1.5 ); float nv = clamp( - dot( n, rd ), 0., 1. );
  vec2 size = vec2( ${w.toFixed(4)}, ${h.toFixed(4)} ), res = vec2( ${res.map((x) => x.toFixed(1)).join(', ')} ), q = ( vXY - .5 ) * size; float sd = rr( q, size * .5, ${r.toFixed(3)} ), px = fwidth( sd );
  vec2 dots = abs( fract( vXY * res ) - .5 ); float grid = 1. - .1 * smoothstep( .36, .48, max( dots.x, dots.y ) ) * ( 1. - smoothstep( .3, .8, length( fwidth( vXY * res ) ) ) );
  vec3 lit = texture2D( uMap, vXY ).rgb * grid * ( 1.05 - .3 * dot( vXY - .5, vXY - .5 ) ) * mix( .55, 1., smoothstep( 0., - .028, sd ) );
  float inside = smoothstep( 0., - px, sd ); vec3 col = lit; // 圓角外面透明，露出底下的黑框
  float F = ${shine.toFixed(3)} + ${(1 - shine).toFixed(3)} * pow( 1. - nv, 5. ); gl_FragColor = vec4( col * ( 1. - F ) + env( reflect( rd, n ), .02 ) * F, inside );${TAIL}`, { uMap: { value: map } })
  m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2
  Object.defineProperty(m, 'map', { get: () => m.uniforms.uMap.value, set: (t) => { m.uniforms.uMap.value = t } })
  return m
}

// —— 攝影棚：白的柔光箱、灰的牆、黑的隔板，下方一點桃紅反光。銀漆要有灰階才像銀 ——
const VDIR = 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }'
// 反射環境每個 renderer 只做一次就留著：重做要編譯 shader，換機會頓半秒多。約 4 MB，不會累積
const rooms = new WeakMap()
function room(renderer) {
  if (rooms.has(renderer)) return rooms.get(renderer)
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, vertexShader: VDIR, fragmentShader: /* glsl */`varying vec3 d;
    float box( vec2 p, vec4 b, float s ) { vec2 a = smoothstep( b.xz - s, b.xz + s, p ) * ( 1. - smoothstep( b.yw - s, b.yw + s, p ) ); return a.x * a.y; }
    void main() { vec3 n = normalize( d ); vec2 p = degrees( vec2( atan( n.x, n.z ), asin( clamp( n.y, -1., 1. ) ) ) );
      vec3 k = mix( vec3( .36, .34, .41 ), vec3( .62, .63, .72 ), smoothstep( -10., 80., p.y ) ); k = mix( k, vec3( .72, .60, .68 ) * .8, smoothstep( -14., -60., p.y ) );
      k = mix( k, vec3( .035, .03, .05 ), .85 * max( box( p, vec4( 26., 84., -30., 60. ), 8. ), box( p, vec4( -140., -92., -40., 60. ), 9. ) ) ); k = mix( k, vec3( .05, .04, .07 ), .3 * box( p, vec4( -100., 100., -16., 2. ), 7. ) );
      vec2 q = p; q.y -= ( p.x + 46. ) * .2; k = mix( k, vec3( 1., .99, .98 ) * mix( 1.6, 6., smoothstep( 0., 55., q.y ) ), box( q, vec4( -82., -18., 4., 60. ), 2.5 ) );
      k += vec3( .95, .97, 1. ) * 9. * box( p, vec4( 102., 112., -40., 66. ), 1.5 ) + vec3( 1., .8, .92 ) * 3. * box( p, vec4( -164., -150., -30., 60. ), 2. ) + vec3( 1. ) * 2.4 * box( p, vec4( 12., 17., -6., 56. ), 1.5 ) + vec3( 1. ) * 1.6 * smoothstep( 74., 84., p.y );
      gl_FragColor = vec4( k, 1. ); }` }), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), m); s.add(ball); const rt = pm.fromScene(s, 0, 0.1, 50, { size: 256 }); ball.geometry.dispose(); m.dispose(); pm.dispose()
  rooms.set(renderer, rt.texture); return rt.texture
}
export function studio(renderer, quality = 'high') {
  const lights = new THREE.Group(), key = new THREE.DirectionalLight('#fff8f6', 1.15), rim = new THREE.DirectionalLight('#ffc8e4', 0.9); key.position.set(-3.6, 5.4, 6); rim.position.set(5, 2, -3.4); key.castShadow = quality !== 'low'; key.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024); key.shadow.radius = 4; key.shadow.bias = -0.0003; key.shadow.normalBias = 0.012; Object.assign(key.shadow.camera, { left: -3.2, right: 3.2, top: 3.4, bottom: -3.4, near: 1, far: 18 }); lights.add(key, key.target, rim, rim.target, new THREE.HemisphereLight('#f4f2ff', '#e8c4dc', 0.25))
  return { env: room(renderer), lights, dispose() { lights.children.forEach((l) => l.dispose?.()) } }
}

// —— 背景：銀粉漸層、流線、圓環刻度、十字、網格、光暈。uShade 是手機的柔和影子（位置和大小）——
export function backdropMesh() {
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uAspect: { value: 1.3 }, uTime: { value: 0 }, uShade: { value: new THREE.Vector4(0.03, -0.05, 0.2, 0.42) } }, vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = vec4( position.xy, 1., 1. ); }', fragmentShader: /* glsl */`varying vec2 v; uniform float uAspect, uTime; uniform vec4 uShade;
    float ln( float d, float w ) { float px = fwidth( d ); return smoothstep( w + px, w, abs( d ) ); }
    float glow( vec2 p, vec2 c, float r ) { return exp( - dot( p - c, p - c ) / ( r * r ) ); }
    void main() {
      vec2 p = v * vec2( uAspect, 1. ); vec3 pink = ${c('#ff4fa6')}, silver = ${c('#dcdbe8')}, white = vec3( 1. );
      vec3 k = mix( ${c('#a9a9c2')}, ${c('#e2dfec')}, smoothstep( -1., .9, p.y + p.x * .25 ) ); k = mix( k, ${c('#ff9fce')},   .58 * smoothstep( .15, -1.35, p.y * .8 - p.x * .45 ) );
      for ( int i = 0; i < 4; i ++ ) { float f = float( i ), y = p.y + .34 * sin( p.x * ( .9 + f * .12 ) + f * .55 + uTime * .05 ) + .18 * f - .28, band = smoothstep( .0, .02, y ) * smoothstep( .30, .02, y ); k = mix( k, i == 1 || i == 3 ? pink : white, band * ( i == 1 ? .34 : i == 3 ? .2 : .36 ) ); k = mix( k, white, ln( y, .0022 ) * .85 ); } // 流線體：上緣利、往下淡掉
      k += pink * .5 * glow( p, vec2( .95, -.75 ), .55 ) * .5 + white * .16 * glow( p, vec2( -.62, .62 ), .5 );
      vec2 o = p - vec2( .1, .12 ); float r = length( o ), a = atan( o.y, o.x ) + uTime * .02;
      k = mix( k, white, .8 * ln( r - .84, .0022 ) ); k = mix( k, pink, .8 * ln( r - .9, .0035 ) * step( .15, fract( a * .4774 + .1 ) ) * step( fract( a * .4774 + .1 ), .72 ) ); k = mix( k, white, .55 * ln( r - 1.02, .012 ) * step( .5, fract( a * .3183 ) ) );
      float tick = smoothstep( .1, .06, abs( fract( a * 19.0986 ) - .5 ) ) * step( .862, r ) * step( r, .882 ); k = mix( k, ${c('#8b86a6')}, tick * .7 );
      vec2 g = abs( fract( p * 2.6 + .5 ) - .5 ) / 2.6; float plus = step( min( g.x, g.y ), .0016 ) * step( max( g.x, g.y ), .015 ); k = mix( k, ${c('#8b86a6')}, plus * .55 * smoothstep( .75, 1.05, length( p ) ) );
      float fy = - p.y - .5; if ( fy > 0. ) { vec2 q = vec2( p.x / ( fy + .12 ) * .62, 1. / ( fy + .12 ) ); vec2 e = abs( fract( q ) - .5 ), w = fwidth( q ); float net = max( smoothstep( w.x * 1.4, 0., .5 - e.x ), smoothstep( w.y * 1.4, 0., .5 - e.y ) ); k = mix( k, white, net * .6 * smoothstep( 0., .3, fy ) ); }
      for ( int i = 0; i < 5; i ++ ) { float f = float( i ); vec2 b = vec2( sin( f * 2.4 + .6 ) * 1.15, cos( f * 1.7 + 2.2 ) * .8 ); float R = .05 + .035 * fract( f * .618 ), D = length( p - b ); k = mix( k, white, .3 * smoothstep( R, R - .01, D ) + .35 * ln( D - R, .0015 ) ); }
      vec2 s = ( p - uShade.xy ) / uShade.zw; k = mix( k, ${c('#7a3f78')}, .42 * exp( - dot( s * s, s * s ) * .55 ) );
      gl_FragColor = vec4( k, 1. );
      #include <colorspace_fragment>
    }` }), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.renderOrder = -100; o.raycast = () => {}; o.onBeforeRender = (_, __, cam) => { m.uniforms.uAspect.value = cam.aspect ?? 1.3 }; return o
}

// 乙的光和材質：白棚、半透明塑膠（high 真的透光；mid、low 用「染色＋反光」兩層疊出同樣的樣子）、白色直條紋、銀漆、軟膠、背景
import * as THREE from 'three'

export const WINDOW = { y: 0.62, rx: 0.6, ry: 0.46, n: 2.5 }
export const seam = (x) => -0.62 - 0.2 * Math.cos(x * 1.9) + 0.16 * x // 蓋子上那道接縫，微微往一邊揚起
const f = (v) => v.toFixed(3), SEAM = '( -.62 - .2 * cos( vP.x * 1.9 ) + .16 * vP.x )', HOLE = `( pow( abs( vP.x / ${f(WINDOW.rx)} ), ${f(WINDOW.n)} ) + pow( abs( ( vP.y - ${f(WINDOW.y)} ) / ${f(WINDOW.ry)} ), ${f(WINDOW.n)} ) )`
// 蓋子內面兩道弧線：弧線外面是直條紋，中間是平滑的白
export const ARC = { top: (x) => 0.84 - 0.16 * x * x, low: (x) => -1.0 + 0.1 * x * x }
// 著色程式越少，第一次載入越快：裁切（uCut）和條紋範圍（uZone）都用 uniform，不另外編一支
const CUTS = { lid: 1, smile: 2, lens: 3 }
function patch(m, name, { cut, zone = 0, glow = 0, normal = '', light = '', basic = '' }) {
  const u = { uCut: { value: CUTS[cut] ?? 0 }, uZone: { value: zone }, uGlow: { value: glow } }, more = basic && ' varying vec3 vN, vV;'
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;' + more).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;' + (basic && ' vN = normalMatrix * normal; vV = -( modelViewMatrix * vec4( position, 1. ) ).xyz;'))
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCut, uZone, uGlow; varying vec3 vP;' + more).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if ( uCut > .5 ) { float over = vP.y - ${SEAM}, hole = ${HOLE}; if ( uCut < 1.5 ? ( over < 0. || hole < 1. ) : uCut < 2.5 ? over > 0. : hole > 1. ) discard; }`)
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + basic).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + light)
  }
  m.customProgramCacheKey = () => name; return m
}
const TINT = 'mix( vec3( .13, .84, .84 ), vec3( 0., .30, .46 ), smoothstep( .12, .95, gv ) )', GV = 'float gv = 1. - saturate( abs( dot( normal, normalize( vViewPosition ) ) ) );'
// 半透明彩色塑膠：真的看得進去；邊緣比較厚，所以顏色更深更飽和，再從裡面透一點光
export const gel = ({ cut } = {}) => patch(new THREE.MeshPhysicalMaterial({ roughness: 0.05, transmission: 1, depthWrite: false, thickness: 0.14, ior: 1.42, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5 }), 'b-gel', { cut, light: `${GV} diffuseColor.rgb = ${TINT}; totalEmissiveRadiance += vec3( 0., .26, .32 ) * pow( gv, 3. ) * .5;` })
// 不用 transmission 的版本：一層把後面的顏色乘成水藍綠（tint），一層只加反光（glassy 加 glow）
export const tint = ({ cut } = {}) => patch(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true }), 'b-tint', { cut, basic: `vec3 vn = normalize( vN ); float gv = 1. - abs( dot( vn, normalize( vV ) ) ); diffuseColor.rgb = ${TINT} * vec3( .98, .93, .93 );` })
export const glassy = ({ cut, power = 1, glow = 0, spec = 0.5 * power } = {}) => patch(new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.015, ior: 1.6, specularIntensity: spec, envMapIntensity: power, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), 'b-glass', { cut, glow, light: `${GV} totalEmissiveRadiance += vec3( 0., .26, .32 ) * pow( gv, 3. ) * .5 * uGlow;` })
// 白色直條紋：細細的凹槽，太遠時淡掉才不會閃。inner：蓋子內面，只有兩道弧線外面有條紋
export const striped = ({ cut, inner = false } = {}) => patch(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }), 'b-stripe', { cut, zone: +inner, normal: `
  float zone = mix( 1., min( 1., step( .84 - .16 * vP.x * vP.x, vP.y ) + step( vP.y, -1. + .1 * vP.x * vP.x ) ), uZone );
  float sx = vP.x * 30., keep = 1. - smoothstep( .25, .6, fwidth( sx ) ), wave = fract( sx ) - .5, groove = zone * smoothstep( .16, .04, abs( wave ) );
  normal = normalize( normal + vec3( sign( wave ) * groove * .22 * keep, 0., 0. ) );`, light: 'diffuseColor.rgb *= mix( vec3( 1. ), vec3( .66, .84, .86 ), groove * .75 * keep + .1 * zone * ( 1. - keep ) );' })
// 其他零件全部用同一種設定（都帶透明漆，沒有的給 0.001），共用一支程式
export const solid = (o) => new THREE.MeshPhysicalMaterial({ clearcoat: 0.001, clearcoatRoughness: 0.2, ...o })
export const silver = (color, roughness) => solid({ color, metalness: 1, roughness })
export const rubber = (color, roughness = 0.6) => solid({ color, roughness, clearcoat: roughness < 0.5 ? 0.5 : 0.001 })

// 白棚：很亮，但有兩片黑板，亮面才有邊界
export function studio(renderer) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: /* glsl */`
    varying vec3 d; float box( vec2 p, vec4 b, float s ){ vec2 a = smoothstep( b.xz - s, b.xz + s, p ) * ( 1. - smoothstep( b.yw - s, b.yw + s, p ) ); return a.x * a.y; }
    void main(){ vec3 n = normalize( d ); vec2 p = degrees( vec2( atan( n.x, n.z ), asin( clamp( n.y, -1., 1. ) ) ) );
      vec3 c = mix( vec3( .60, .72, .76 ), vec3( .95, 1., 1.02 ), smoothstep( -30., 70., p.y ) );
      c = mix( c, vec3( .10, .20, .23 ), .9 * max( box( p, vec4( 34., 92., -50., 62. ), 7. ), box( p, vec4( -132., -84., -50., 62. ), 7. ) ) );
      c = mix( c, vec3( .30, .42, .46 ), box( p, vec4( -84., 34., -24., 14. ), 9. ) * .75 );
      vec2 q = p; q.y -= ( p.x + 46. ) * .14; c = mix( c, vec3( 1., .99, .97 ) * mix( 2.6, 11., smoothstep( 14., 56., q.y ) ), box( q, vec4( -78., -22., 14., 62. ), 1.4 ) );
      float s = p.x + 44. - ( p.y + 10. ) * .28, v = smoothstep( -44., -32., p.y ) * smoothstep( 8., 2., p.y ); c += 7. * v * smoothstep( -5., -4., s ) * pow( 1. - smoothstep( -4., 8., s ), 1.6 );
      float t = p.x - 47. - ( p.y - 4. ) * .34, w = smoothstep( -30., -14., p.y ) * smoothstep( 62., 34., p.y ); c += 9. * w * smoothstep( -9., -8.2, t ) * pow( 1. - smoothstep( -8.2, 10., t ), 1.5 ) + 5. * w * smoothstep( -13.6, -13., t ) * ( 1. - smoothstep( -11.8, -11.2, t ) );
      c += 11. * box( p, vec4( 112., 121., -34., 66. ), 1.2 ) + 2.4 * box( p, vec4( 20., 25., -10., 50. ), 1.2 );
      c += vec3( 1., .80, .62 ) * .5 * box( p, vec4( 10., 80., -78., -40. ), 10. );
      gl_FragColor = vec4( c, 1. ); }` })
  const s = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat), pm = new THREE.PMREMGenerator(renderer); s.add(ball); const t = pm.fromScene(s, 0, 0.1, 50); for (const o of [ball.geometry, mat, pm]) o.dispose(); return t
}
// 白底、彩色光暈、細圓環、網格、十字記號；中間留乾淨
export function backdrop() {
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ratio: { value: 1.3 } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4( position.xy, 1., 1. ); }', fragmentShader: /* glsl */`
    varying vec2 v; uniform float ratio; float line( float d, float w ){ float a = fwidth( d ); return 1. - smoothstep( w * a, ( w + 1. ) * a, abs( d ) ); }
    void main(){ vec2 p = v * vec2( ratio, 1. ); vec3 c = mix( vec3( .90, .955, .965 ), vec3( 1. ), smoothstep( -1.1, .5, p.y ) );
      c = mix( c, vec3( .36, .90, .92 ), .62 * exp( -dot( p - vec2( -.95, .62 ), p - vec2( -.95, .62 ) ) * 1.9 ) );
      c = mix( c, vec3( 1., .66, .30 ), .60 * exp( -dot( p - vec2( 1.15, -.72 ), p - vec2( 1.15, -.72 ) ) * 2.3 ) );
      c = mix( c, vec3( .62, .84, 1. ), .42 * exp( -dot( p - vec2( 1.05, .85 ), p - vec2( 1.05, .85 ) ) * 2.4 ) );
      vec2 o = p - vec2( .34, .10 ); float r = length( o ), a = atan( o.y, o.x ), ink = 0.;
      ink += line( r - .78, .3 ) * .8 + line( r - .82, .1 ) * .45 + line( r - 1.12, .1 ) * .5;
      ink += ( 1. - smoothstep( .012, .016, abs( r - .95 ) ) ) * step( .45, fract( a * 7.64 ) ) * step( .2, a ) * step( a, 1.9 ) * .55;
      ink += step( abs( r - 1.12 ), .022 ) * step( fract( a * 28.65 ), .06 ) * .8;
      vec2 g = p * 9.; float grid = max( line( fract( g.x + .5 ) - .5, 0. ), line( fract( g.y + .5 ) - .5, 0. ) ); ink += grid * .30 * smoothstep( .25, 1.1, length( p - vec2( .5, -.2 ) ) ) * smoothstep( .6, -.9, p.y );
      vec2 k = abs( p - vec2( -.92, -.62 ) ); ink += step( min( k.x, k.y ), .003 ) * step( max( k.x, k.y ), .04 ); k = abs( p - vec2( 1.02, .66 ) ); ink += step( min( k.x, k.y ), .003 ) * step( max( k.x, k.y ), .04 );
      c = mix( c, vec3( .10, .62, .68 ), clamp( ink, 0., 1. ) * .42 );
      gl_FragColor = vec4( c, 1. );
      #include <colorspace_fragment>
    }` })
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.onBeforeRender = (r, s, eye) => { m.uniforms.ratio.value = eye.aspect || 1 }; o.raycast = () => {}; o.frustumCulled = false; o.renderOrder = -10; return o
}
// 半透明的東西影子裡會透出顏色：外圈灰藍、中間一塊亮的水藍綠
export function shadow() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: `varying vec2 p; void main(){ float r = length( p * vec2( 1., 1.1 ) ), a = exp( -r * r * 7. ) * .62 * smoothstep( 1., .6, r ), k = exp( -dot( p - vec2( .12, 0. ), p - vec2( .12, 0. ) ) * 26. ); gl_FragColor = vec4( mix( vec3( .02, .22, .27 ), vec3( .05, .78, .76 ), k * .85 ), a );
    #include <colorspace_fragment>
    }` })
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m)
}

// 相機專用的反射環境：黑白分明的攝影棚柔光箱，加上一點主題色的天和地。
// 背景的反射環境整片是主題色，金屬和亮面塑膠照到會變成同一種顏色，所以相機自己帶。
import * as THREE from 'three'

const TINT = { // 頂、水平、地
  orchard: ['#fff6e6', '#b98c55', '#ff9a1c'], island: ['#f4fdff', '#6fa9b4', '#12b5b0'], sunset: ['#fff0fa', '#a8608f', '#ff4f8a'],
}
// Y2K：藍、水藍、粉的漸層天地加大燈條，鉻面上才有一條一條流動的顏色。暗部是藍紫
const Y2K = /* glsl */`
  varying vec3 d;
  float box( vec2 p, vec4 b, float s ){ vec2 a = smoothstep( b.xz - s, b.xz + s, p ) * ( 1. - smoothstep( b.yw - s, b.yw + s, p ) ); return a.x * a.y; }
  void main(){
    vec3 n = normalize( d ); vec2 p = degrees( vec2( atan( n.x, n.z ), asin( clamp( n.y, -1., 1. ) ) ) );
    vec3 blue = vec3( .03, .28, .95 ), aqua = vec3( .06, .66, .95 ), pink = vec3( .95, .10, .46 ), lilac = vec3( .36, .10, .85 ), deep = vec3( .13, .02, .36 );
    p.y += 7. * sin( radians( p.x ) * 2. );
    vec3 c = mix( pink, lilac, smoothstep( -10., 10., p.y ) );
    c = mix( c, deep, smoothstep( 10., 18., p.y ) * smoothstep( 34., 26., p.y ) );
    c = mix( c, aqua, smoothstep( 27., 40., p.y ) );
    c = mix( c, blue, smoothstep( 46., 70., p.y ) );
    c = mix( c, deep, smoothstep( 5., -2., p.y ) * smoothstep( -22., -9., p.y ) );
    c = mix( c, aqua * .7, smoothstep( -34., -62., p.y ) );
    c = mix( c, deep, max( box( p, vec4( 64., 104., -40., 60. ), 6. ), box( p, vec4( -108., -70., -40., 60. ), 6. ) ) * .9 );
    c = mix( c, deep, box( p, vec4( -12., 26., -4., 30. ), 8. ) * .7 );
    c += vec3( 1. ) * ( box( p, vec4( -62., -30., 22., 54. ), 1.2 ) * 7. + box( p, vec4( 42., 52., -30., 64. ), 1.2 ) * 6. + box( p, vec4( -122., -112., -20., 62. ), 1.5 ) * 4. );
    c += vec3( 1., .12, .65 ) * ( box( p, vec4( -52., -40., -50., 12. ), 2.5 ) * 3. + box( p, vec4( 148., 172., -12., 60. ), 3. ) * 3.5 );
    c += vec3( .08, .75, 1. ) * ( box( p, vec4( 16., 60., -54., -36. ), 4. ) * 2.6 + box( p, vec4( 110., 124., -30., 50. ), 2.5 ) * 3. );
    c += vec3( 1. ) * ( box( p, vec4( -10., 28., 38., 45. ), 2. ) * 2.5 + smoothstep( 76., 84., p.y ) * .8 );
    gl_FragColor = vec4( c, 1. );
  }`
const FRAG = /* glsl */`
  varying vec3 d; uniform vec3 uT, uH, uG;
  float box( vec2 p, vec4 b, float s ){ vec2 a = smoothstep( b.xz - s, b.xz + s, p ) * ( 1. - smoothstep( b.yw - s, b.yw + s, p ) ); return a.x * a.y; }
  void main(){
    vec3 n = normalize( d ); vec2 p = degrees( vec2( atan( n.x, n.z ), asin( clamp( n.y, -1., 1. ) ) ) );
    vec3 c = mix( uH * .55, uT * .95, smoothstep( 0., 75., p.y ) );
    c = mix( c, uH * .09, smoothstep( 1., -3., p.y ) );            // 地平線下一條暗帶，金屬才會亮
    c = mix( c, uG * .62, smoothstep( -16., -55., p.y ) );
    float flag = max( box( p, vec4( 62., 104., -40., 48. ), 6. ), box( p, vec4( -100., -70., -30., 60. ), 6. ) );
    flag = max( flag, box( p, vec4( -16., 34., 26., 66. ), 7. ) * .85 );
    flag = max( flag, box( p, vec4( -70., -18., -62., -20. ), 7. ) * .8 );
    c *= 1. - .9 * flag;
    float key = box( p, vec4( -62., -22., 17., 60. ), 1.2 );       // 左上大窗
    key *= 1. - .93 * max( smoothstep( 1.5, .7, abs( p.x + 42. ) ), smoothstep( 1.4, .6, abs( p.y - 39. ) ) );
    vec3 w = vec3( 1., .975, .94 );
    c += w * ( key * 9. + box( p, vec4( 41., 53., -26., 62. ), 1.5 ) * 7. + box( p, vec4( -122., -108., -20., 60. ), 2. ) * 5. );
    c += w * ( box( p, vec4( 150., 170., -10., 60. ), 2. ) * 5. + box( p, vec4( 14., 60., -58., -36. ), 5. ) * 2.2 );
    c += w * box( p, vec4( -50., -39., -46., 12. ), 3.5 ) * 3.2;   // 機身正面斜看時的一道柔光
    c += w * smoothstep( 72., 80., p.y ) * 1.2;
    gl_FragColor = vec4( c, 1. );
  }`
export function createStudio(renderer) {
  const cache = {}
  return {
    get(id) {
      if (cache[id]) return cache[id].texture
      const pm = new THREE.PMREMGenerator(renderer), [t, h, g] = (TINT[id] ?? TINT.orchard).map((c) => new THREE.Color(c)), s = new THREE.Scene()
      const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, depthWrite: false, uniforms: { uT: { value: t }, uH: { value: h }, uG: { value: g } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: id === 'y2k' ? Y2K : FRAG })
      const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat); s.add(ball)
      cache[id] = pm.fromScene(s, 0, 0.1, 50, { size: 256 })
      ball.geometry.dispose(); mat.dispose(); pm.dispose()
      return cache[id].texture
    },
    dispose() { for (const k in cache) cache[k].dispose() },
  }
}
// 拉絲金屬：沿半徑方向多取幾次反射，才會出現車床面特有的扇形亮光
export const fanOn = { value: 1 } // low 時只取一次反射
export function fan(shader) {
  shader.uniforms.uFan = fanOn
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <envmap_physical_pars_fragment>', `#include <envmap_physical_pars_fragment>
      #if defined( USE_ENVMAP ) && defined( USE_ANISOTROPY )
      uniform float uFan;
      vec3 fanRadiance( vec3 v, vec3 n, float r, vec3 t ){
        if( uFan < .5 ) return getIBLRadiance( v, n, r );
        return getIBLRadiance( v, n, r ) * .26 + ( getIBLRadiance( v, normalize( n + t * .17 ), r ) + getIBLRadiance( v, normalize( n - t * .17 ), r ) ) * .2
          + ( getIBLRadiance( v, normalize( n + t * .4 ), r ) + getIBLRadiance( v, normalize( n - t * .4 ), r ) ) * .17; }
      #endif`)
    .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace(/getIBLAnisotropyRadiance\([^;]*;/, 'fanRadiance( geometryViewDir, geometryNormal, material.roughness * .8, material.anisotropyT );'))
}

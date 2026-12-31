// 千禧花束的材質：鉻、果凍、泡泡。反射直接用算的（不吃環境貼圖），所以反射帶乾淨、顏色飽和，也比真花的材質省
import * as THREE from 'three'

export const gelU = { uTime: { value: 0 }, uInv: { value: new THREE.Matrix4() } }
const c = (hex) => `vec3(${new THREE.Color(hex).toArray().map((x) => x.toFixed(4)).join(',')})`

const VERT = `
attribute float aThin; // 0＝鉻、1＝果凍、2＝珍珠
varying vec3 vN, vW, vC; varying float vK, vDeep;
uniform float uTime; uniform mat4 uInv;
void main() {
  vec3 p = position, n = normal;
  if ( uv.x != 0.0 ) { // 翅膀：uv.x 是左右（-1、1），繞著身體開合，拍幾下停一下
    float ph = 0.0;
    #ifdef USE_INSTANCING
      ph = float( gl_InstanceID ) * 2.1;
    #endif
    float t = uTime * 1.1 + ph, beat = smoothstep( -0.2, 0.7, sin( t * 0.55 ) ), a = uv.x * ( 0.42 + 0.34 * sin( t * 1.3 ) * ( 1.0 - beat ) + 0.55 * beat * sin( t * 5.0 ) ), s = sin( a ), k = cos( a );
    p = vec3( p.x * k - p.z * s, p.y, p.x * s + p.z * k ); n = vec3( n.x * k - n.z * s, n.y, n.x * s + n.z * k );
  }
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = M * instanceMatrix;
  #endif
  vec4 w = M * vec4( p, 1.0 ); vW = w.xyz; vN = mat3( M ) * n; vK = aThin; vC = color;
  #ifdef USE_INSTANCING_COLOR
    vC *= instanceColor;
  #endif
  vec3 q = ( uInv * w ).xyz; vDeep = max( smoothstep( -0.25, 0.42, q.z ), smoothstep( 0.62, 1.1, length( q.xy ) ) ); // 鏡頭口深處
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const COMMON = `
varying vec3 vN, vW, vC; varying float vK, vDeep; uniform float uTime;
float box( vec3 r, vec3 d, vec3 u, vec2 size, float soft ) { // 一盞長方形燈箱在反射裡的樣子
  vec3 v = cross( d, u ); float k = dot( r, d ), c = min( size.x, size.y ) * 0.85; vec2 q = abs( vec2( dot( r, v ), dot( r, u ) ) / max( k, 0.05 ) ) - size + c; // 圓角，高光才會圓圓的
  return k > 0.0 ? 1.0 - smoothstep( 0.0, soft, length( max( q, 0.0 ) ) - c ) : 0.0;
}
const vec3 D1 = normalize( vec3( -0.42, 0.62, 0.66 ) ), U1 = normalize( vec3( 0.25, 0.75, -0.55 ) ), D2 = normalize( vec3( 0.86, 0.2, 0.46 ) ), U2 = normalize( vec3( -0.1, 1.0, -0.2 ) );
float lamps( vec3 r, float soft ) { return max( box( r, D1, normalize( U1 - D1 * dot( U1, D1 ) ), vec2( 0.42, 0.2 ), soft ), 0.8 * box( r, D2, normalize( U2 - D2 * dot( U2, D2 ) ), vec2( 0.07, 0.62 ), soft ) ); }
vec3 studio( vec3 r ) { // 天空藍、銀白、地平線一道深紫、下面反粉紅
  float y = r.y + 0.09 * sin( r.x * 3.1 + r.z * 1.7 + uTime * 0.25 ) + 0.03 * sin( r.x * 7.0 - r.z * 5.0 );
  vec3 up = mix( ${c('#ffffff')}, ${c('#a9e6ff')}, smoothstep( 0.02, 0.2, y ) ); up = mix( up, ${c('#4d8dff')}, smoothstep( 0.18, 0.5, y ) ); up = mix( up, ${c('#cfd9ff')}, smoothstep( 0.52, 0.72, y ) ); up = mix( up, ${c('#ffffff')}, smoothstep( 0.76, 0.9, y ) );
  vec3 dn = mix( ${c('#3b1fa8')}, ${c('#8b56ff')}, smoothstep( 0.02, 0.2, - y ) ); dn = mix( dn, ${c('#ff7ad2')}, smoothstep( 0.16, 0.42, - y ) ); dn = mix( dn, ${c('#ffe3f6')}, smoothstep( 0.45, 0.68, - y ) ); dn = mix( dn, ${c('#a98bff')}, smoothstep( 0.72, 0.95, - y ) );
  float w = max( fwidth( y ), 0.004 ); return mix( dn, up, smoothstep( - w, w, y ) );
}`
const FRAG = `${COMMON}
void main() {
  vec3 n = normalize( vN ), v = normalize( cameraPosition - vW ); if ( dot( n, v ) < 0.0 ) n = - n;
  float nv = clamp( dot( n, v ), 0.0, 1.0 ), f = pow( 1.0 - nv, 3.0 ); vec3 r = reflect( - v, n ), env = studio( r ); float lamp = lamps( r, 0.05 );
  // 鉻
  vec3 chrome = env * mix( vec3( 1.0 ), vC, 0.55 ) + lamp * 0.9;
  // 果凍：中間厚、顏色深；邊緣薄、透光發亮；光從左上進去，在右下聚成一塊亮
  vec3 deep = mix( vC, vC * vC, 0.5 ) * 0.84, rim = mix( vC, vec3( 1.0 ), 0.42 ) * 1.12;
  float through = pow( clamp( dot( n, normalize( vec3( 0.45, -0.75, 0.35 ) ) ) * 0.62 + 0.45, 0.0, 1.0 ), 2.2 );
  vec3 gel = mix( deep, rim, pow( 1.0 - nv, 1.7 ) ) + vC * through * 0.75 + mix( vec3( 1.0, 0.62, 0.9 ), vec3( 0.75, 0.92, 1.0 ), smoothstep( -0.6, 0.7, r.y ) ) * ( 0.04 + 0.34 * f ); // 果凍的反射要柔，不能有硬邊的地平線
  gel = mix( gel, vec3( 1.0 ), lamp * 0.86 );
  // 珍珠：白底，上面偏藍、下面偏粉，邊緣一圈淡紫，高光柔一點
  vec3 pearl = mix( ${c('#ffc4ea')}, ${c('#d3ecff')}, smoothstep( -0.7, 0.7, r.y ) ); pearl = mix( ${c('#ffffff')}, pearl, 0.35 + 0.65 * pow( 1.0 - nv, 1.2 ) ) * mix( vec3( 1.0 ), vC, 0.6 ); pearl = mix( pearl, ${c('#c79bff')}, 0.55 * f ) + lamps( r, 0.25 ) * 0.25;
  vec3 col = vK < 1.0 ? mix( chrome, gel, vK ) : mix( gel, pearl, vK - 1.0 );
  col *= mix( ${c('#4a35a8')}, vec3( 1.0 ), vDeep );
  gl_FragColor = vec4( col, 1.0 );
  #include <colorspace_fragment>
}`
const FILM = `${COMMON}
void main() { // 泡泡：中間幾乎看不見，邊緣一圈虹彩
  vec3 n = normalize( vN ), v = normalize( cameraPosition - vW ); float nv = clamp( abs( dot( n, v ) ), 0.0, 1.0 ), f = pow( 1.0 - nv, 1.7 ); vec3 r = reflect( - v, n );
  vec3 hue = 0.5 + 0.5 * cos( 6.2832 * ( vec3( 0.0, 0.33, 0.62 ) + nv * 1.5 + n.y * 0.35 + uTime * 0.04 ) ); hue = mix( hue * hue, ${c('#ff8ad8')}, 0.25 );
  float lamp = lamps( r, 0.06 ) + 0.5 * lamps( vec3( - r.x, - r.y, r.z ), 0.12 );
  gl_FragColor = vec4( mix( hue * 1.15, vec3( 1.0 ), clamp( lamp, 0.0, 1.0 ) ), clamp( 0.1 + f * 1.5 + lamp, 0.0, 1.0 ) );
  #include <colorspace_fragment>
}`
const make = (fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms: gelU, vertexShader: VERT, fragmentShader, vertexColors: true, toneMapped: false, ...o })
export const gelMat = () => make(FRAG)
export const filmMat = () => make(FILM, { transparent: true, depthWrite: false })

// Y2K 共用材質（手機在用，之後相機的 y2k 主題也用）：珠光漆、半透明果凍、拋光金屬、霧面軟膠、玻璃、光暈
// 都要自己指定 envMap（y2k 的 studio），envMapIntensity 用 1 左右。顏色漸層和閃粉是用物件座標算的，零件的原點要對
import * as THREE from 'three'

const P = (o) => new THREE.MeshPhysicalMaterial(o)
const patch = (s, at, code) => { s.fragmentShader = s.fragmentShader.replace(at, at + code) }

// 珠光漆：上丁香紫、下珍珠粉，側過去轉淡藍；漆面底下有細閃粉，外面一層厚透明漆
// flake：閃粉強度；grain：每單位幾片；span：漸層在 y 方向 ±span 之間走完
export function lacquer(top, bottom, edge, { flake = 1, grain = 95, span = 1.5, streak = 0 } = {}) {
  const m = P({ roughness: 0.34, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.012, iridescence: 0.55, iridescenceIOR: 1.45, iridescenceThicknessMinimum: 250, iridescenceThicknessMaximum: 450 })
  const u = { uTop: { value: new THREE.Color(top) }, uBottom: { value: new THREE.Color(bottom) }, uEdge: { value: new THREE.Color(edge) }, uFlake: { value: flake }, uGrain: { value: grain }, uSpan: { value: span }, uStreak: { value: streak } }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; uniform vec3 uTop, uBottom, uEdge; uniform float uFlake, uGrain, uSpan, uStreak;
      vec3 h3( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ) - .5; }`)
    // 一格一片亮片，每片歪一點；格子小到快要比像素小時淡掉，遠看才不會閃雜點
    patch(s, '#include <normal_fragment_maps>', `
      vec3 cell = floor( vP * uGrain ), tilt = h3( cell );
      // 亮片是圓點，不是整格方塊
      vec3 off = fract( vP * uGrain ) - .5 - h3( cell + 11. ) * .3;
      float fine = uFlake * ( 1. - smoothstep( .3, .75, length( fwidth( vP ) ) * uGrain ) ) * ( 1. - smoothstep( .25, .5, length( off.xy ) ) );
      normal = normalize( normal + tilt * .26 * fine );`)
    patch(s, '#include <emissivemap_fragment>', `
      float pv = 1. - saturate( abs( dot( nonPerturbedNormal, normalize( vViewPosition ) ) ) );
      vec3 pc = mix( uBottom, uTop, smoothstep( -uSpan, uSpan, vP.y + .7 * vP.x ) );
      pc = mix( pc, uEdge, smoothstep( .25, .8, pv ) );
      pc *= 1. + h3( cell + 7. ).x * .16 * fine;
      diffuseColor.rgb = pc;
      totalEmissiveRadiance += pc * .05 + vec3( .9, .8, 1. ) * step( .47, h3( cell + 3. ).y ) * .55 * fine;
      // 兩道長條柔光：燈固定在鏡頭這邊，手機一轉就在漆面上滑過去；兩道中間壓暗
      vec3 rv = reflect( -normalize( vViewPosition ), nonPerturbedNormal );
      float along = rv.x * .9 + rv.y * .45;
      float band = smoothstep( .09, .0, abs( along + .2 ) ) + .6 * smoothstep( .035, .0, abs( along - .2 ) );
      float shade = smoothstep( .22, .0, abs( along + .01 ) );
      diffuseColor.rgb *= 1. - .3 * shade * uStreak;
      totalEmissiveRadiance += vec3( 1., .95, 1. ) * band * .42 * uStreak;`)
  }
  m.customProgramCacheKey = () => 'lacquer'
  return m
}

// 半透明果凍：正面看得進去、顏色深；側邊亮而厚。反光不跟著透明度變淡
// deep：正面顏色壓深多少（0 不壓）
export function gel(color, { alpha = 0.62, glow = 1, deep = 0.58, solid = false } = {}) {
  const m = P({ color, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.01, transparent: !solid, opacity: solid ? 1 : alpha, emissive: color, emissiveIntensity: 0 })
  m.onBeforeCompile = (s) => {
    patch(s, '#include <emissivemap_fragment>', `
      float gv = 1. - saturate( abs( dot( normal, normalize( vViewPosition ) ) ) );
      float gr = gv * gv;
      totalEmissiveRadiance += diffuseColor.rgb * ( ${(0.04 * glow).toFixed(3)} + ${(0.9 * glow).toFixed(3)} * gr ) + vec3( .55, .4, .6 ) * gr * gv * ${glow.toFixed(2)};
      diffuseColor.rgb *= ${(1 - deep).toFixed(3)} + ${deep.toFixed(3)} * gv;
      diffuseColor.a = mix( diffuseColor.a, 1., smoothstep( .15, .75, gv ) );`)
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      diffuseColor.a = max( diffuseColor.a, min( 1., dot( totalSpecular, vec3( .5 ) ) ) );
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'gel' + glow + '/' + deep
  return m
}

export const metal = (color = '#dfe3ff', roughness = 0.07) => P({ color, metalness: 1, roughness })
// 霧面軟膠：不反光，只有一層柔柔的絨感
export const matte = (color) => P({ color, roughness: 0.72, specularIntensity: 0.25, sheen: 0.6, sheenRoughness: 0.55, sheenColor: '#b89cff' })
// 只把反光加上去的玻璃
export const glass = (strength = 1) => P({ color: '#000000', roughness: 0.015, ior: 1.6, specularIntensity: 0.5 * strength, envMapIntensity: strength, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })

// 一張往外淡掉的圓角光暈，燈和背光共用
export function haloTexture(round = 0.5) {
  const c = globalThis.document?.createElement('canvas')
  if (!c) return new THREE.Texture()
  c.width = c.height = 128
  const x = c.getContext('2d')
  x.filter = 'blur(14px)'; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(30, 30, 68, 68, 68 * round); x.fill()
  return new THREE.CanvasTexture(c)
}

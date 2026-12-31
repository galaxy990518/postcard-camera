import * as THREE from 'three'
import { fan } from './studio.js'
import { silver } from './y2k-look.js'
import { brushed, prism, flashGlow, braid, peel, lemonSlice } from './textures.js'

// 頂點遮蔽：縫隙和零件根部變暗，亮面塑膠才有「裝上去」的感覺
// 頂蓋：越側對觀眾的面越往暖色加深，和後面的白色大字才分得開；正對的面不受影響
const EDGE = `
  float capEdge = smoothstep( .28, .92, 1. - saturate( dot( geometryNormal, geometryViewDir ) ) );
  vec3 capTint = mix( vec3( 1. ), uEdge, capEdge );
  reflectedLight.directDiffuse *= capTint; reflectedLight.indirectDiffuse *= capTint;
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= 1. - .7 * capEdge; clearcoatSpecularDirect *= 1. - .6 * capEdge;
  #endif`
const edge = { value: new THREE.Color() }
function capShader(s) {
  s.uniforms.uEdge = edge
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uEdge;').replace('#include <aomap_fragment>', '#include <aomap_fragment>' + EDGE)
}
function occluded(m, extra) {
  m.onBeforeCompile = (s) => {
    extra?.(s)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float occ; varying float vOcc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOcc = occ;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOcc;').replace('#include <aomap_fragment>', `#include <aomap_fragment>
      reflectedLight.indirectDiffuse *= vOcc; reflectedLight.indirectSpecular *= vOcc; reflectedLight.directDiffuse *= mix( 1.0, vOcc, 0.6 ); reflectedLight.directSpecular *= float( ${extra === fan ? 0.22 : 0.8} );
      #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= vOcc; clearcoatSpecularDirect *= vOcc;
      #endif`)
  }
  m.customProgramCacheKey = () => (extra ? 'occ-' + extra.name : 'occ')
  return m
}
// 手腕繩：甩動時下半段慢半拍，彎成弧線
const bend = { value: new THREE.Vector3() } // 由 strap.js 每格更新
function bendable(m) {
  m.onBeforeCompile = (s) => { s.uniforms.uBend = bend; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uBend;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += uBend * position.y * position.y;') }
  m.customProgramCacheKey = () => 'bend'
  return m
}
const P = (o) => new THREE.MeshPhysicalMaterial(o)

// —— Y2K ——
// 果凍：邊緣透亮、暗部帶藍紫，不會發灰。不用 transmission
const RIM = `
  float jr = 1. - saturate( abs( dot( normal, normalize( vViewPosition ) ) ) );
  totalEmissiveRadiance += diffuseColor.rgb * ( .05 + .85 * jr * jr ) + vec3( .03, .0, .16 ) * jr;`
// 果凍殼：機身泡泡糖粉、往左下帶丁香紫；上蓋水藍。側過去透出另一個顏色
const PEARL = `
  vec3 pp = vPearl;
  float pg = smoothstep( -1.4, 1.2, pp.x * .6 + pp.y * .9 + .15 * sin( pp.x * 2.1 + pp.y * 2.7 ) );
  float pv = 1. - saturate( abs( dot( normal, normalize( vViewPosition ) ) ) );
  vec3 pc = mix( vec3( .27, .06, .78 ), vec3( .88, .035, .34 ), pg );
  pc = mix( pc, vec3( .95, .20, .62 ), smoothstep( .3, .85, pv ) );
  diffuseColor.rgb = pc;
  totalEmissiveRadiance += pc * ( .09 + .45 * pv * pv );`
function pearlShader(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPearl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPearl = position;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPearl;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + PEARL)
}
const withBend = (s) => { s.uniforms.uBend = bend; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uBend;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += uBend * position.y * position.y;') }
function extend(mat, key, bent, frag) {
  mat.onBeforeCompile = (s) => { if (bent) withBend(s); if (frag) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + frag) }
  mat.customProgramCacheKey = () => key + (bent ? '-bend' : '')
  return mat
}
export const jelly = (color, bent) => extend(P({ color, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 0.5 }), 'jelly', bent, RIM)
export const pearl = (bent) => extend(P({ color: '#e9ddff', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 250, iridescenceThicknessMaximum: 480 }), 'pearl', bent, RIM)
export const chrome = (bent) => extend(P({ color: '#d6dcff', metalness: 1, roughness: 0.06 }), 'chrome', bent)

// Y2K 的鉻、銀鍊、銀箔、黑縫共用同一支著色程式，只差參數（少編幾支，切主題才不會頓）。k 是 1 的才跟著繩子彎
export function sharedChrome(k, params) {
  const m = P({ color: '#f3f1fa', metalness: 1, roughness: 0.06, ...params }), uK = { value: k }
  m.onBeforeCompile = (s) => { s.uniforms.uBend = bend; s.uniforms.uBendK = uK; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uBend; uniform float uBendK;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += uBend * position.y * position.y * uBendK;') }
  m.customProgramCacheKey = () => 'y2k-chrome'
  return m
}

export function createMaterials() {
  const br = brushed(), weave = braid(), lemon = lemonSlice(), peelN = peel(), prismN = prism(), glow = flashGlow()
  const plastic = { roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.035, specularIntensity: 0.3 }
  const m = {
    body: occluded(P({ ...plastic })),
    cap: occluded(P({ ...plastic }), capShader),
    // 車床拉絲：紋路繞圈，反光沿半徑拉長成扇形
    metal: occluded(P({ metalness: 1, roughness: 0.34, roughnessMap: br.rough, normalMap: br.normal, normalScale: new THREE.Vector2(0.35, 0.35), anisotropy: 0.8, anisotropyRotation: Math.PI / 2 }), fan),
    // 拋光倒角和滾花：反光銳利
    polish: occluded(P({ metalness: 1, roughness: 0.13 })),
    knurl: occluded(P({ metalness: 1, roughness: 0.24 })),
    black: occluded(P({ color: '#050508', polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.25, specularIntensity: 0.2 })),
    gloss: occluded(P({ color: '#050507', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 })),
    // 只加反光、不擋後面，當作透明玻璃
    glass: P({ color: '#000000', roughness: 0.02, ior: 1.7, specularIntensity: 0.55, specularColor: '#a9c8ff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
    prism: P({ color: '#000000', roughness: 0.08, ior: 1.9, normalMap: prismN, normalScale: new THREE.Vector2(0.25, 0.25), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
    glow: P({ color: '#8d8a86', metalness: 0.7, roughness: 0.35, normalMap: prismN, normalScale: new THREE.Vector2(0.3, 0.3), emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 1.1 }),
    ink: occluded(P({ color: '#141216', roughness: 0.5 })),
    mark: occluded(P({ ...plastic })), // 刻度色線
    // Y2K 的銀漆外殼和上蓋。沒掛到零件上就不會編譯
    silverBody: silver('body'),
    silverCap: silver('cap'),
    blade: P({ color: '#4d5470', metalness: 1, roughness: 0.3, side: THREE.DoubleSide }),
    finder: P({ color: '#12308f', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.01, iridescence: 1, iridescenceIOR: 1.8, emissive: '#0a2a9a', emissiveIntensity: 0.5 }),
    screen: P({ color: '#040406', roughness: 0.12, specularIntensity: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, emissive: '#000000' }),
    strap: bendable(P({ map: weave.map, normalMap: weave.normal, roughness: 0.78, sheen: 0.35, sheenRoughness: 0.5 })),
    crimp: P({ roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }),
    orange: P({ color: '#fb7600', roughness: 0.42, specularIntensity: 0.35, normalMap: peelN, normalScale: new THREE.Vector2(0.7, 0.7), clearcoat: 0.3, clearcoatRoughness: 0.2 }),
    leaf: P({ color: '#1f8a1c', roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.15, side: THREE.DoubleSide, emissive: '#2f9a10', emissiveIntensity: 0.08 }),
    lemonFace: P({ map: lemon.map, normalMap: lemon.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#ffffff', emissiveMap: lemon.map, emissiveIntensity: 0.18 }),
    lemonRind: P({ color: '#ffc800', roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
    starFill: P({ color: '#f3b4ff', roughness: 0.05, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, flatShading: true }),
    starShine: P({ color: '#000000', roughness: 0.02, ior: 2.2, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, flatShading: true }),
  }
  const textures = [br.normal, br.rough, weave.map, weave.normal, lemon.map, lemon.normal, peelN, prismN, glow]
  const all = Object.values(m)
  return { m, setEnv(t) { all.forEach((x) => { x.envMap = t }) }, linkBend: (v) => { bend.value = v }, setCapEdge: (r, g, b) => edge.value.setRGB(r, g, b), paintStrap: weave.paint, dispose() { Object.values(m).forEach((x) => x.dispose()); textures.forEach((t) => t.dispose()) } }
}

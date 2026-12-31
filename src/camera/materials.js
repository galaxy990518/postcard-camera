import * as THREE from 'three'
import { fan } from './studio.js'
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

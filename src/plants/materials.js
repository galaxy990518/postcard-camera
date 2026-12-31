import * as THREE from 'three'
import { col } from './util.js'

// 背光：光從花瓣後面穿過來，越靠邊緣（aThin=1）越透
// 另外把漫射光自己收一次肩：光再強也停在飽和的顏色，不會被色調映射洗白
export function translucent(mat, amount, tint = '#ffffff', core = 0.35, gain = 0.6, top = 0.76) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTrans = { value: amount }; s.uniforms.uTint = { value: col(tint) }; s.uniforms.uCore = { value: core }; s.uniforms.uKnee = { value: new THREE.Vector2(gain, top) }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aThin;\nvarying float vThin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvThin = aThin;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTrans;\nuniform float uCore;\nuniform vec2 uKnee;\nuniform vec3 uTint;\nvarying float vThin;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      vec3 backLight = vec3( 0.0 );
      #if NUM_DIR_LIGHTS > 0
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
        backLight += directionalLights[ i ].color * pow( saturate( dot( - normal, directionalLights[ i ].direction ) * 0.75 + 0.25 ), 1.5 );
      }
      #pragma unroll_loop_end
      #endif
      #ifdef USE_ENVMAP
        backLight += 0.6 * getIBLIrradiance( - normal );
      #endif
      #ifdef LEAF_DEPTH // 鏡頭深處的葉子照不到天空，反光跟著變暗，不然推近看會是灰白色
        float open = smoothstep( 0.3, 0.95, vColor.g ); reflectedLight.indirectSpecular *= open; reflectedLight.directSpecular *= open;
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= open; clearcoatSpecularDirect *= open;
        #endif
      #endif
      reflectedLight.directDiffuse += backLight * RECIPROCAL_PI * diffuseColor.rgb * uTint * uTrans * mix( uCore, 1.0, vThin * vThin );
      vec3 lit = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) * uKnee.x;
      float pk = max( lit.r, max( lit.g, lit.b ) ), lo = uKnee.y * 0.5, hi = uKnee.y - lo;
      float want = pk > lo ? lo + hi * ( 1.0 - exp( - ( pk - lo ) / hi ) ) : pk;
      reflectedLight.directDiffuse = lit * want / max( pk, 1e-4 ); reflectedLight.indirectDiffuse = vec3( 0.0 );`)
  }
  mat.customProgramCacheKey = () => 'plant-translucent'
  return mat
}
const phys = (o) => new THREE.MeshPhysicalMaterial(o)
export const petalMat = (t, o = {}) => translucent(phys({ map: t.map, bumpMap: t.bump, bumpScale: o.bump ?? 1.4, color: o.color ?? '#ffffff', vertexColors: true, roughness: o.rough ?? 0.5, specularIntensity: o.spec ?? 0.32, clearcoat: o.coat ?? 0.0, clearcoatRoughness: 0.45, side: THREE.DoubleSide }), o.trans ?? 0.9, o.tint ?? '#ffffff', o.core ?? 0.35, o.gain, o.top)
export const leafMat = (t, o = {}) => translucent(phys({ defines: { STANDARD: '', PHYSICAL: '', LEAF_DEPTH: '' }, map: t.map, bumpMap: t.bump, bumpScale: o.bump ?? 2.5, alphaMap: t.alpha ?? null, alphaTest: t.alpha ? 0.5 : 0, vertexColors: true, roughness: 0.38, specularIntensity: 0.7, clearcoat: 0.7, clearcoatRoughness: 0.24, envMapIntensity: 0.48, side: THREE.DoubleSide }), 0.75, '#d8ff5a', 0.6, 0.85, 0.9)
export const partMat = () => translucent(phys({ vertexColors: true, roughness: 0.42, specularIntensity: 0.6, clearcoat: 0.35, clearcoatRoughness: 0.35 }), 0.25, '#ffffff', 1)
export const rindMat = (t) => translucent(phys({ map: t.map, bumpMap: t.bump, bumpScale: 1.6, vertexColors: true, roughness: 0.4, clearcoat: 0.75, clearcoatRoughness: 0.22 }), 0.12, '#ffffff', 1, 0.75, 1.05)
// 切面：反光層也跟著果粒起伏，才會是一顆一顆的水光而不是整片玻璃
export const fleshMat = (t, trans) => {
  const m = translucent(phys({ map: t.map, bumpMap: t.bump, bumpScale: 3.6, vertexColors: true, roughness: 0.3, specularIntensity: 0.8, clearcoat: 1, clearcoatRoughness: 0.13, envMapIntensity: 0.5 }), trans, '#ffffff', 1, 0.68, 1.0), base = m.onBeforeCompile
  m.onBeforeCompile = (s) => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal = normalize( mix( clearcoatNormal, normal, 0.7 ) );\n#endif') }
  m.customProgramCacheKey = () => 'plant-flesh'; m.userData.keep = true // 果肉只有幾片，省電時照樣用完整材質，不然會變淡
  return m
}
// 省電版：同一套貼圖和顏色，拿掉凹凸和反光層，用低一點的粗糙度補回光澤
export const lite = (full) => {
  const m = full.clone(); m.userData = {}; m.onBeforeCompile = full.onBeforeCompile; m.customProgramCacheKey = full.customProgramCacheKey
  if (full.clearcoat) { m.roughness = full.roughness * 0.8; m.specularIntensity = 1 }
  m.bumpMap = null; m.clearcoat = 0; return m
}

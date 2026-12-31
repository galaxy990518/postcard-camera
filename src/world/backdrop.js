// 遠景先畫到一張比較小的圖，再貼滿畫面；和陰影輪流更新，每張畫面的工作量才平均
import * as THREE from 'three'
import { quad, QUAD_VERT } from './util.js'
import { GLSL_VIG } from './post.js'

const K = { high: 1, mid: 0.75, low: 0.5 }

export function createBackdrop(renderer, shared) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), size = new THREE.Vector2(), cam = new THREE.Camera(), scene = new THREE.Scene()
  const show = quad(new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, vertexShader: QUAD_VERT, uniforms: { ...shared, t: { value: rt.texture }, uLinear: { value: 0 } },
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float uLinear; ${GLSL_VIG}
      void main(){ vec4 c = vec4(grain(texture2D(t, vUv).rgb * corner(vUv)), 1.); gl_FragColor = uLinear > .5 ? sRGBTransferEOTF(c) : c; }`,
  }))
  scene.add(show)
  let quality = 'high', shown = null, age = 9
  // stage.detail＝[比例, 最高幾像素]：樹影和雲本來就柔，海面的碎光要細
  function fit(stage) {
    renderer.getDrawingBufferSize(size); const [k, max] = stage.detail, s = Math.min(k * K[quality], (max * K[quality]) / size.y), w = Math.max(1, Math.round(size.x * s)), h = Math.max(1, Math.round(size.y * s))
    if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); age = 9 }
    stage.grainSize?.(s < 0.95 ? 0.8 / h : 0)
  }
  return {
    scene, cam, // 給 warm() 先編譯
    setQuality(q) { quality = q; age = 9 },
    refresh() { age = 9 },
    tick(dt) { age += dt },
    // 平常每秒更新約 30 次
    draw(stage, camera) {
      if (stage !== shown) { shown = stage; age = 9 }
      if (age > 0.024) {
        age = 0; fit(stage); const was = renderer.getRenderTarget()
        renderer.setRenderTarget(rt); renderer.render(stage.far, camera); renderer.setRenderTarget(was)
      }
      show.material.uniforms.uLinear.value = renderer.getRenderTarget() ? 1 : 0 // 換主題留住舊畫面時，存的是線性色
      renderer.render(scene, cam)
      if (stage.near) renderer.render(stage.near, camera)
    },
    dispose() { rt.dispose(); show.geometry.dispose(); show.material.dispose() },
  }
}

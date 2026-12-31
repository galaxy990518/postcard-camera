import * as THREE from 'three'

// 鍵帽與機殼常共用材質。每顆鍵只分開亮度參數，沿用原本的貼圖、印刷和繪製次數。
export function createKeyLight(id, switches) {
  const tint = new THREE.Color({ a: '#009cff', b: '#ff9619', c: '#ff329d' }[id])
  const changed = []
  for (const [object, state] of switches) {
    const pulse = { value: 0 }
    state.pulse = pulse
    object.traverse(mesh => {
      if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial) return
      if (!mesh.userData.part?.startsWith('key:')) return
      // 甲的 OK 在方向盤底下，有自己的行程和光。
      for (let o = mesh; o !== object; o = o.parent) if (switches.has(o)) return
      const source = mesh.material
      const mat = source.clone()
      mat.customProgramCacheKey = () => source.customProgramCacheKey() + '/phone-key'
      mat.onBeforeCompile = (shader, renderer) => {
        source.onBeforeCompile(shader, renderer)
        shader.uniforms.keyPulse = pulse
        shader.uniforms.keyTint = { value: tint }
        shader.fragmentShader = 'uniform float keyPulse; uniform vec3 keyTint;\n' + shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `float ink = smoothstep(0.025, 0.45, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));
           outgoingLight = mix(outgoingLight, keyTint * (0.42 + ink * 1.85) + 0.18 * outgoingLight, keyPulse);
           #include <opaque_fragment>`)
      }
      changed.push({ mesh, source })
      mesh.material = mat
    })
  }
  return () => {
    for (const { mesh, source } of changed) {
      mesh.material.dispose()
      mesh.material = source
    }
  }
}

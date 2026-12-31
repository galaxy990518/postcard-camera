// 等第一支真的畫過，才在空檔逐支建立模型。low 只記場景，不排預載。
export function idle() {
  return new Promise(resolve => {
    if (globalThis.requestIdleCallback) requestIdleCallback(resolve, { timeout: 1400 })
    else setTimeout(resolve, 32)
  })
}

export function createWarmup(renderer, toneFor, visible) {
  let scene, eye

  function afterDisplay(mesh, run) {
    const original = mesh.onAfterRender
    mesh.onAfterRender = function (r, world, camera, ...args) {
      original.call(this, r, world, camera, ...args)
      if (r.getRenderTarget()) return
      mesh.onAfterRender = original
      scene = world
      eye = camera
      requestAnimationFrame(run)
    }
  }

  // 一般 render target 會關閉色調映射，回到畫面還得重新編譯。
  // 借用正式場景、相機與輸出，在瀏覽器送出這一幀之前把原畫面畫回去。
  function submit(unit, draw) {
    const old = visible()
    const tone = renderer.toneMapping
    const pairs = [[old.root, unit.root], [old.model.lights, unit.model.lights], [old.model.backdrop, unit.model.backdrop]]
    try {
      for (const [from, to] of pairs) {
        if (!from.parent) continue
        from.parent.add(to)
        from.removeFromParent()
      }
      renderer.toneMapping = toneFor?.(unit.id) ?? tone
      if (!draw) return renderer.compileAsync(scene, eye)
      renderer.render(scene, eye)
    } finally {
      for (const [from, to] of pairs) {
        if (!to.parent) continue
        to.parent.add(from)
        to.removeFromParent()
      }
      renderer.toneMapping = tone
      if (draw) renderer.render(scene, eye)
    }
  }

  async function prepare(unit, valid, quiet) {
    if (!scene) return
    await submit(unit, false)
    if (!valid()) return
    await quiet()
    if (!valid()) return
    submit(unit, true)
    // 等 GPU 完成首畫，避免把尚在佇列裡的工作算進第一次切換。
    const gl = renderer.getContext()
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) return
    gl.flush()
    while (valid() && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
      await new Promise(requestAnimationFrame)
    }
    gl.deleteSync(fence)
  }
  return { afterDisplay, prepare, dispose() { scene = eye = null } }
}

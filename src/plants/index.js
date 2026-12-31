// 從鏡頭冒出來的植物。介面見 docs/分工/共同約定.md
import * as THREE from 'three'
import { LAYOUTS } from './layouts.js'
import { buildTheme } from './build.js'
import { createSprings } from './springs.js'
import { fine } from './materials.js'
import { createFall } from './fall.js'
import { drops, C } from './candy.js'
import { gelMat, gelU } from './gel.js'

export function createPlants() {
  const group = new THREE.Group(); group.name = 'plants'
  const cache = {} // 每套主題只建一次，切換時只換顯示，不重建也不漏記憶體
  const falls = {}, petals = () => (LAYOUTS[cur.id].kit ? (falls.candy ??= createFall(group, { geos: drops(), mat: gelMat(), colors: [C.pink, C.cyan, C.lilac, C.pearl] })) : (falls.petal ??= createFall(group))) // 掉落的花瓣，或星星和愛心
  let cur = null, last = null, first = true, idle = 0
  let level = 'high'
  const input = { ray: new THREE.Ray(), ndc: new THREE.Vector2(9, 9), on: false }
  return {
    group,
    setTheme(id) {
      if (!LAYOUTS[id] || cur?.id === id) return
      if (cur) { cur.root.visible = false; last = cur; idle = 6 }
      if (!cache[id]) { const t = buildTheme(id, LAYOUTS[id]); t.springs = createSprings(t); cache[id] = t; group.add(t.root) }
      cur = cache[id]; cur.root.visible = true; cur.setQuality(level, true)
      cur.springs.reset(first ? 1 : 0); first = false // 第一次直接長好，之後換主題時從鏡頭裡竄出來
    },
    setPointer(ray, ndc) { input.ray.copy(ray); input.ndc.copy(ndc); input.on = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 },
    update(dt, time) { if (cur && LAYOUTS[cur.id].kit) { gelU.uTime.value = time; gelU.uInv.value.copy(group.matrixWorld).invert() } cur?.springs.update(dt, time, input, group); for (const k in falls) falls[k].update(dt)
      if (idle > 0 && (idle -= dt) <= 0) for (const k in cache) if (cache[k] !== cur && cache[k] !== last) cache[k].release() // 顯示卡只留目前和上一套
    },
    // 點花：回傳有沒有點到。花會彈一下掉花瓣，果實會重重晃
    tap(ray) { const hit = cur?.springs.tap(ray, group); if (hit && !hit.host.bloom.fruit) petals().drop(hit.at, hit.host.bloom); return !!hit },
    // 印出明信片時呼叫：8 朵花各掉 3 片（共 24 片），往外散開再飄落，整叢花跟著晃一下。回傳掉了幾片
    burst() { const list = cur?.springs.burst(group) ?? []; for (const { at, way, bloom } of list) petals().drop(at, { ...bloom, petals: 3 }, way); return list.length * 3 },
    falling: () => Object.values(falls).reduce((n, f) => n + f.alive(), 0), // 空中還有幾片花瓣
    // 'high' | 'mid' | 'low'：只改每個東西畫幾個面，不重建，所以不會閃
    setQuality(id) { if (id === level) return; level = id; fine.value = id === 'high' ? 1 : 0; if (cur) { cur.setQuality(id); cur.springs.fade() } },
    // 開場：整叢從鏡頭裡竄出來，每枝先後不同，約 1.6 秒，最後彈一下
    grow() { cur?.springs.reset(0, true) },
    stats: () => cur?.stats(), // 三角形數量
    debug: () => cur?.springs.debug(),
    dispose() { for (const k in falls) { falls[k].dispose(); delete falls[k] } for (const t of Object.values(cache)) { t.root.removeFromParent(); t.dispose() } for (const k in cache) delete cache[k]; cur = null },
  }
}

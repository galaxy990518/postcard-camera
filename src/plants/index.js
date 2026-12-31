// 從鏡頭冒出來的植物。介面見 docs/分工/共同約定.md
import * as THREE from 'three'
import { LAYOUTS } from './layouts.js'
import { buildTheme } from './build.js'
import { createSprings } from './springs.js'
import { fine } from './materials.js'
import { createFall } from './fall.js'

export function createPlants() {
  const group = new THREE.Group(); group.name = 'plants'
  const cache = {} // 每套主題只建一次，切換時只換顯示，不重建也不漏記憶體
  const fall = createFall(group)
  let cur = null, first = true
  let level = 'high'
  const input = { ray: new THREE.Ray(), ndc: new THREE.Vector2(9, 9), on: false }
  return {
    group,
    setTheme(id) {
      if (!LAYOUTS[id] || cur?.id === id) return
      if (cur) cur.root.visible = false
      if (!cache[id]) { const t = buildTheme(id, LAYOUTS[id]); t.springs = createSprings(t); cache[id] = t; group.add(t.root) }
      cur = cache[id]; cur.root.visible = true; cur.setQuality(level, true)
      cur.springs.reset(first ? 1 : 0); first = false // 第一次直接長好，之後換主題時從鏡頭裡竄出來
    },
    setPointer(ray, ndc) { input.ray.copy(ray); input.ndc.copy(ndc); input.on = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 },
    update(dt, time) { cur?.springs.update(dt, time, input, group); fall.update(dt) },
    // 點花：回傳有沒有點到。花會彈一下掉花瓣，果實會重重晃
    tap(ray) { const hit = cur?.springs.tap(ray, group); if (hit && !hit.host.bloom.fruit) fall.drop(hit.at, hit.host.bloom); return !!hit },
    // 印出明信片時呼叫：8 朵花各掉 3 片（共 24 片），往外散開再飄落，整叢花跟著晃一下。回傳掉了幾片
    burst() { const list = cur?.springs.burst(group) ?? []; for (const { at, way, bloom } of list) fall.drop(at, { ...bloom, petals: 3 }, way); return list.length * 3 },
    falling: () => fall.alive(), // 空中還有幾片花瓣
    // 'high' | 'mid' | 'low'：只改每個東西畫幾個面，不重建，所以不會閃
    setQuality(id) { if (id === level) return; level = id; fine.value = id === 'high' ? 1 : 0; if (cur) { cur.setQuality(id); cur.springs.fade() } },
    // 開場：整叢從鏡頭裡竄出來，每枝先後不同，約 1.6 秒，最後彈一下
    grow() { cur?.springs.reset(0, true) },
    stats: () => cur?.stats(), // 三角形數量
    debug: () => cur?.springs.debug(),
    dispose() { fall.dispose(); for (const t of Object.values(cache)) { t.root.removeFromParent(); t.dispose() } for (const k in cache) delete cache[k]; cur = null },
  }
}

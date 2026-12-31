// 頂面的快門鈕、轉盤、出紙口內壁；正面觀景窗、閃光燈；背面螢幕、轉輪、小圓鈕
import * as THREE from 'three'
import { lathe, diamondKnurl, straightKnurl, toTop, toBack, move, sweep, rrect, pad, sdRR, clamp } from './geo.js'
import { HY, SLOT, FINDER, FLASH, SCREEN } from './body.js'

export const SHUTTER = { x: -1.27, z: 0 }, DIAL = { x: -0.47, z: 0 }, WHEEL = { x: -1.49, y: 0.3 }, DOT = { x: -1.49, y: -0.27 }
const brush = { uRep: 3, vScale: 6, steps: 3 }, fine = { steps: 3 }

// 平頂轉盤：菱格滾花側面、拋光倒角、拉絲頂面。z=0 是底
export const DIAL_STEP = Math.PI / 6 // 一格 30 度
function dial(add, place, R, H, marks) {
  add('polish', place(lathe([[R - 0.04, -0.06], [R + 0.004, -0.06, 0, 0.4], [R + 0.004, 0.018, 0.008, 0.8], [R - 0.02, 0.024]], 72, fine)))
  add('knurl', place(diamondKnurl(R, 0.018, H - 0.026, 54, 0.02)))
  add('polish', place(lathe([[R - 0.02, H - 0.03], [R + 0.002, H - 0.027, 0.004], [R - 0.004, H - 0.008, 0.006], [R - 0.028, H, 0.006], [R - 0.036, H]], 72, fine)))
  add('metal', place(lathe([[R - 0.034, H], [R - 0.045, H - 0.006, 0.003, 0.8], [R * 0.5, H - 0.012, 0.03], [0.001, H - 0.013]], 72, brush)))
  // 頂面刻度和一條色線，轉動才看得出來
  const bar = (r, a, len, w) => place(new THREE.BoxGeometry(len, w, 0.007).translate(r, 0, H - 0.01).rotateZ(a))
  for (let i = 0; i < marks; i++) if (i) add('ink', bar(R * 0.76, Math.PI / 2 + i / marks * Math.PI * 2, 0.026, 0.009))
  add('mark', bar(R * 0.6, Math.PI / 2, R * 0.5, 0.036))
}
export const buildDial = (add) => dial(add, toTop, 0.295, 0.185, 12)
export const buildWheel = (add) => dial(add, toBack, 0.275, 0.125, 12)
export const buildDot = (add) => add('metal', toBack(lathe([[0.112, 0.02, 0, 0.4], [0.112, 0.076, 0.012], [0.05, 0.072, 0.02], [0.001, 0.07]], 56, brush)))

export function buildDetails(add) {
  const at = (x, z) => (g) => move(toTop(g), x, HY, z), back = (x, y, z = -0.5) => (g) => move(toBack(g), x, y, z)
  // 快門鈕底座（按下去時不動）
  const S = at(SHUTTER.x, SHUTTER.z)
  add('knurl', S(straightKnurl(0.334, 0.022, 0.066, 90, 0.01)))
  add('polish', S(lathe([[0.3, -0.05], [0.338, -0.05, 0, 0.4], [0.338, 0.024, 0.006, 0.8], [0.31, 0.026]], 72, fine)))
  add('polish', S(lathe([[0.31, 0.063], [0.338, 0.063, 0.005], [0.338, 0.086, 0.012], [0.3, 0.094, 0.01], [0.272, 0.094, 0.008], [0.266, 0.02, 0, 0.1]], 72, fine)))
  // 轉盤旁的對準點（不動）
  add('mark', at(DIAL.x + 0.35, 0)(lathe([[0.022, -0.01], [0.022, 0.012, 0.005], [0.001, 0.017]], 20)))
  // 出紙口內壁
  const slot = sweep(rrect(SLOT.w, SLOT.h, SLOT.h / 2 - 0.001, 10), [[0.004, 0.0, 0, 0.3], [0.0, -0.05, 0, 0.2], [-0.006, -0.3, 0, 0.02], [-0.06, -0.62, 0, 0]])
  add('black', move(toTop(slot), SLOT.x, HY, 0))

  add('black', move(toTop(pad(SLOT.w - 0.04, SLOT.h - 0.004, SLOT.h / 2 - 0.004, () => -0.5, 6, 4, () => 0)), SLOT.x, HY, 0))

  // 觀景窗：黑框、內凹斜壁、深處一顆小鏡片
  const F = (g) => move(g, FINDER.x, FINDER.y, 0), fz = 0.545
  const fl = rrect(FINDER.w, FINDER.h, FINDER.r, 5)
  add('gloss', F(sweep(fl, [[0, 0.46, 0, 0.4], [0, fz, 0.012], [-0.034, fz, 0.007], [-0.042, 0.5, 0, 0.8], [-0.085, 0.36, 0, 0.35], [-0.16, 0.355, 0, 0.3]])))
  add('black', F(pad(FINDER.w - 0.12, FINDER.h - 0.1, 0.02, () => 0.35, 4, 4, () => 0.3)))
  // 閃光燈：金屬細框、反光碗
  const L = (g) => move(g, FLASH.x, FLASH.y, 0), ll = rrect(FLASH.w, FLASH.h, FLASH.r, 6)
  add('polish', L(sweep(ll, [[0, 0.46, 0, 0.4], [0, fz, 0.01], [-0.018, fz, 0.007], [-0.024, 0.5, 0, 0.7], [-0.03, 0.46, 0, 0.6]])))

  // 背面：縮放轉輪和小圓鈕
  add('polish', back(DOT.x, DOT.y)(lathe([[0.13, -0.05], [0.14, -0.05, 0, 0.4], [0.14, 0.05, 0.012], [0.12, 0.052, 0.006], [0.114, 0.03, 0, 0.3]], 56, fine)))
}

// 會動的快門鈕（原點在頂面）
export function buildButton(add) {
  add('polish', toTop(lathe([[0.262, -0.04, 0, 0.1], [0.262, 0.06, 0, 0.35], [0.262, 0.1, 0, 0.9], [0.262, 0.186, 0.016], [0.232, 0.194, 0.006]], 72, fine)))
  add('metal', toTop(lathe([[0.234, 0.194], [0.15, 0.184, 0.04], [0.001, 0.178]], 72, brush)))
}
// 觀景窗裡的小眼睛：原點在眼睛中心，朝 +Z
export function buildEye(add) {
  const R = 0.078, dome = (r) => Math.sqrt(Math.max(0, R * R - r * r))
  add('black', lathe([[0.094, -0.05, 0, 0.4], [0.094, 0.012, 0.01], [0.076, 0.012, 0.006], [0.07, -0.01, 0, 0.4]], 40))
  add('finder', pad(0.15, 0.15, 0.0745, (x, y) => dome(Math.hypot(x, y)) - 0.03, 14, 14))
  add('gloss', lathe([[0.034, dome(0.034) - 0.031], [0.03, dome(0.03) - 0.025, 0.002], [0.001, R - 0.0255]], 28)) // 瞳孔
}
export const EYE = { x: FINDER.x, y: FINDER.y, z: 0.4 }
// 眼皮：上下各一片，原點在窗框邊，往中間長
export const buildLid = () => move(pad(FINDER.w - 0.1, 0.1, 0.012, (x, y) => 0.02 * Math.cos(x * 9) + 0.012 * Math.cos((y + 0.05) * 12), 10, 6, (x, y) => (y < -0.04 ? 0.5 : 1)), 0, -0.05, 0)
export const finderGlass = () => move(pad(FINDER.w - 0.08, FINDER.h - 0.08, 0.03, (x, y) => 0.522 - 0.25 * x * x - 0.4 * y * y, 12, 8), FINDER.x, FINDER.y, 0)
export const flashBowl = () => move(pad(FLASH.w - 0.05, FLASH.h - 0.05, 0.05, (x, y) => 0.44 + 3.2 * y * y + 0.6 * x * x, 16, 14, (x, y) => 0.6 + 0.4 * clamp(-sdRR(x, y, FLASH.w - 0.05, FLASH.h - 0.05, 0.05) / 0.05)), FLASH.x, FLASH.y, 0)
export const flashCover = () => move(pad(FLASH.w - 0.036, FLASH.h - 0.036, FLASH.r - 0.018, (x, y) => { const d = clamp(-sdRR(x, y, FLASH.w - 0.036, FLASH.h - 0.036, FLASH.r - 0.018) / 0.05); return 0.53 + 0.035 * Math.sqrt(Math.max(0, 1 - (1 - d) ** 2)) }, 24, 16), FLASH.x, FLASH.y, 0)
// 螢幕玻璃：微微鼓起，反光才會有漸層
export const screenGlass = () => { const g = pad(SCREEN.w + 0.012, SCREEN.h + 0.012, SCREEN.r, (x, y) => 0.548 - 0.014 * ((x / 1.38) ** 2 + (y / 0.9) ** 2) / 2, 28, 18); return move(toBack(g), SCREEN.x, SCREEN.y, 0) }

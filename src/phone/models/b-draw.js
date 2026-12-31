// 乙的圖：電路板、按鍵字、貼紙、機身印刷。全部自己畫。螢幕畫面由 src/phone/ui.js 負責，不在這裡
import * as THREE from 'three'

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })] }
const tex = (c, more = {}) => Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8, ...more })
// 電路板：走線只走 0、45、90 度，兩端是焊點
export function board() {
  const [c, g] = canvas(1024, 2048); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, r = (a, b) => a + (b - a) * R()
  g.fillStyle = '#2fc0a6'; g.fillRect(0, 0, 1024, 2048); g.lineCap = g.lineJoin = 'round'
  for (let k = 0; k < 46; k++) { let x = Math.round(r(4, 60)) * 16, y = Math.round(r(4, 124)) * 16; const n = 2 + ((R() * 5) | 0), step = 15, d1 = r(40, 260), d2 = r(30, 130), sx = R() < 0.5 ? -1 : 1, sy = R() < 0.5 ? -1 : 1, d3 = r(40, 320); for (let i = 0; i < n; i++) { const X = x + i * step, Y = y; g.strokeStyle = k % 3 ? '#eafff8' : '#ffd24a'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y + sy * (d1 + i * 6 * sx)); g.lineTo(X + sx * d2, Y + sy * (d1 + i * 6 * sx + d2)); g.lineTo(X + sx * d2, Y + sy * (d1 + d2 + d3)); g.stroke(); for (const [px, py] of [[X, Y], [X + sx * d2, Y + sy * (d1 + d2 + d3)]]) { g.fillStyle = '#fff1c0'; g.beginPath(); g.arc(px, py, 7, 0, 7); g.fill(); g.fillStyle = '#0a5a52'; g.beginPath(); g.arc(px, py, 3, 0, 7); g.fill() } } }
  g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '700 22px "Archivo Black", Arial, sans-serif'; for (let i = 0; i < 34; i++) g.fillText(['R', 'C', 'U', 'Q', 'L'][i % 5] + ((r(1, 99)) | 0), r(80, 900), r(80, 1980))
  return tex(c)
}
// 遮蔽罩上的貼紙：條碼和小字
export function sticker() {
  const [c, g] = canvas(512, 288); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 288); g.fillStyle = '#0b2f36'; g.font = '700 46px Arial, "Liberation Sans", sans-serif'; g.fillText('MODEL B-02', 28, 66); g.font = '700 26px Arial, "Liberation Sans", sans-serif'; g.fillText('DC 3.6V  600mAh', 28, 108); for (let x = 28, i = 0; x < 470; i++) { const w = [4, 8, 4, 12, 6][(i * 7) % 5]; g.fillRect(x, 136, w, 86); x += w + [6, 4, 10][(i * 5) % 3] } g.fillText('0 0 2 0 0 1 1 2 3 1', 92, 262); return tex(c)
}
// 按鍵的字：數字大、字母小，深水藍印在白鍵上
export const KEYS = ['1', '2', '3', 'L', 'call', '4', '5', '6', 'R', 'end', '7', '8', '9', '*', '0', '#']
export function keyAtlas() {
  const W = 320, H = 200, [c, g] = canvas(W * 5, H * 4), ABC = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ', 1: '.@/', 0: '+' }
  KEYS.forEach((k, i) => { const x = (i % 5) * W, y = Math.floor(i / 5) * H; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = k === 'call' ? '#19c9b4' : k === 'end' ? '#ff7a12' : '#f6fbfb'; g.fillRect(0, 0, W, H); g.translate(W / 2, H / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = g.strokeStyle = k === 'call' || k === 'end' ? '#ffffff' : '#04646e'; g.lineCap = g.lineJoin = 'round'
    if (k === 'L' || k === 'R') { g.lineWidth = 14; g.beginPath(); g.moveTo(-44, 0); g.lineTo(44, 0); g.stroke() } else if (k === 'call' || k === 'end') { g.rotate(k === 'end' ? 2.36 : 0); g.lineWidth = 22; g.beginPath(); g.moveTo(-38, -28); g.quadraticCurveTo(-26, 26, 34, 38); g.stroke(); g.lineWidth = 34; g.beginPath(); g.moveTo(-40, -28); g.lineTo(-30, -34); g.moveTo(34, 32); g.lineTo(40, 24); g.stroke() }
    else { const a = ABC[k]; g.save(); g.transform(1, 0, -0.16, 1, 0, 0); g.font = '700 118px Arial, "Liberation Sans", sans-serif'; g.fillText(k, a ? -48 : 0, k === '*' ? 26 : 6); if (a) { g.font = '700 42px Arial, "Liberation Sans", sans-serif'; g.fillText(a, 48, 24) } g.restore() } g.restore() })
  return tex(c)
}
// 蓋子上的小字、圓圈、細線、十字。座標和蓋子一樣：x −1～1、y −2～2
export function print(S = 768) {
  const [c, g] = canvas(S * 2, S * 4), X = (x) => (x + 1) * S, Y = (y) => (2 - y) * S; g.lineCap = 'round'
  const word = (s, x, y, size, color, align = 'left', gap = 0) => { g.font = `700 ${size * S}px Arial, "Liberation Sans", sans-serif`; g.letterSpacing = `${gap * S}px`; g.textAlign = align; g.fillStyle = color; g.fillText(s, X(x), Y(y)) }, line = (w, color, f) => { g.lineWidth = w * S; g.strokeStyle = color; g.beginPath(); f(); g.stroke() }
  for (let i = 0; i <= 40; i++) { const a = -0.42 + (i / 40) * 0.84, s = Math.sin(a), k = 0.405, L = i % 5 ? 0.012 : 0.026; line(0.0035, '#0a6d74', () => { g.moveTo(X(s * 1.15), Y(0.62 - k + 0.035 * (1 - Math.cos(a)))); g.lineTo(X(s * 1.15), Y(0.62 - k + 0.035 * (1 - Math.cos(a)) + L)) }) }
  word('SIGNAL', -0.36, 0.975, 0.034, '#0a6d74', 'left', 0.006); word('CLOCK', 0.36, 0.975, 0.034, '#0a6d74', 'right', 0.004)
  const W = 'rgba(255,255,255,.96)', T = '#0a8f96'
  word('DIGITAL CLEAR BODY', 0, 1.17, 0.052, W, 'center', 0.018); for (const x of [-0.5, 0.5]) line(0.006, W, () => { g.moveTo(X(x - 0.025), Y(0.62 + 0.52)); g.lineTo(X(x + 0.025), Y(0.62 + 0.52)); g.moveTo(X(x), Y(1.115)); g.lineTo(X(x), Y(1.165)) })
  word('B-02', 0, -1.4, 0.085, T, 'center', 0.012); line(0.007, '#ff7a12', () => { g.moveTo(X(-0.2), Y(-1.43)); g.lineTo(X(0.2), Y(-1.43)) })
  return tex(c)
}
// 蓋子內面的印刷。座標和內面一樣：x −1～1、y −2～2
export function innerPrint(edge, S = 640) {
  const [c, g] = canvas(S * 2, S * 4), X = (x) => (x + 1) * S, Y = (y) => (2 - y) * S, T = '#0a7f88', O = '#ff7a12'; g.lineCap = 'round'
  const word = (s, x, y, size, color = T, align = 'center', gap = 0.004) => { g.font = `700 ${size * S}px Arial, "Liberation Sans", sans-serif`; g.letterSpacing = `${gap * S}px`; g.textAlign = align; g.fillStyle = color; g.fillText(s, X(x), Y(y)) }, line = (w, color, ...p) => { g.lineWidth = w * S; g.strokeStyle = color; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); g.stroke() }
  // 聽筒兩側的短線，越外面越短
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = s * (0.315 + i * 0.022), h = 0.05 - i * 0.007; line(0.006, i < 2 ? O : T, [x, 1.065 - h], [x, 1.065 + h]) }
  word('CLEAR VOICE', 0, 1.2, 0.036, T, 'center', 0.012)
  word('B-02', -0.62, -1.045, 0.06, T, 'left', 0.006); word('DIGITAL CLEAR BODY', 0.62, -1.04, 0.03, T, 'right', 0.008)
  for (const [x, y] of [[-edge(0.7) + 0.01, 0.7], [edge(0.7) - 0.01, 0.7], [-edge(-0.86), -0.86], [edge(-0.86), -0.86]]) { line(0.005, T, [x - 0.022, y], [x + 0.022, y]); line(0.005, T, [x, y - 0.022], [x, y + 0.022]) }
  for (let i = 0; i <= 20; i++) { const y = -0.7 + i * 0.065, L = i % 5 ? 0.014 : 0.03; for (const s of [-1, 1]) line(0.004, i === 10 ? O : T, [s * edge(y), y], [s * (edge(y) - L), y]) }
  return tex(c)
}

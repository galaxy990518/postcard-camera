import { surface } from './display.js'

const clamp = v => Math.max(0, Math.min(1, v))
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export const threshold = (x, y) => (bayer[(y & 3) * 4 + (x & 3)] + .5) / 16

// 相簿保留整張，桌布置中裁切。只讀縮到螢幕格數的副本。
export function dither(image, width, height, cover, t) {
  const iw = image.naturalWidth ?? image.videoWidth ?? image.width
  const ih = image.naturalHeight ?? image.videoHeight ?? image.height
  if (!iw || !ih) return null
  const ratio = (cover ? Math.max : Math.min)(width / iw, height / ih)
  const w = cover ? width : Math.max(1, Math.round(iw * ratio))
  const h = cover ? height : Math.max(1, Math.round(ih * ratio))
  const g = surface(w, h)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, w, h)
  g.imageSmoothingQuality = 'high'
  g.drawImage(image, (w - iw * ratio) / 2, (h - ih * ratio) / 2, iw * ratio, ih * ratio)
  const pixels = g.getImageData(0, 0, w, h), data = pixels.data
  const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16))
  const ink = rgb(t.ink), bg = rgb(t.bg), hot = rgb(t.hot), mid = rgb(t.mid)
  const coolRamp = [ink,ink,t.blue && rgb(t.blue),bg], warmRamp = [ink,hot,mid,bg]
  const lum = new Uint8Array(w * h)
  const hist = new Uint32Array(256)
  for (let i = 0; i < lum.length; i++) {
    lum[i] = Math.round(.27 * data[i * 4] + .61 * data[i * 4 + 1] + .12 * data[i * 4 + 2])
    hist[lum[i]]++
  }
  function percentile(fraction) {
    let count = 0
    for (let i = 0; i < 256; i++) if ((count += hist[i]) >= fraction * lum.length) return i
    return 255
  }
  const lo = Math.min(110, percentile(.04)), hi = Math.max(150, percentile(.96))
  // 輕度銳化後做有序抖色。乙、丙以照片的冷暖色保留對比，甲只用兩色。
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    const avg = (lum[x ? i - 1 : i] + lum[x + 1 < w ? i + 1 : i] + (lum[i - w] ?? lum[i]) + (lum[i + w] ?? lum[i])) / 4
    const local = (lum[x < 3 ? i : i - 3] + lum[x + 3 >= w ? i : i + 3] + (lum[i - 3 * w] ?? lum[i]) + (lum[i + 3 * w] ?? lum[i])) / 4
    const contrast = (lum[i] - avg) * .5 + (lum[i] - local) * (t.id === 'a' ? .95 : .5)
    const v = clamp((lum[i] + contrast - lo) / (hi - lo))
    const mix = threshold(x, y)
    const red = data[i * 4], green = data[i * 4 + 1], blue = data[i * 4 + 2]
    let color
    if (t.id === 'a') color = v > mix ? bg : ink
    if (t.id === 'b') {
      const tint = red > (green + blue) / 2 + 12 ? hot : mid
      color = v < .55 ? (v / .55 > mix ? tint : ink) : ((v - .55) / .45 > mix ? bg : tint)
    }
    if (t.id === 'c') {
      const cool = (blue + green) / 2 > red + 12
      const ramp = cool ? coolRamp : warmRamp
      color = ramp[Math.floor(v * 3 + mix)]
    }
    data[i*4] = color[0]
    data[i*4+1] = color[1]
    data[i*4+2] = color[2]
  }
  g.putImageData(pixels,0,0)
  return g.canvas
}

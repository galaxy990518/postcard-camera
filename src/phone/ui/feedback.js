import { surface } from './display.js'

// 只在輸入時擷取一次低解析度畫面。轉場分格覆蓋，顯示期間仍可繼續按鍵。
export function feedback() {
  let previous, age = 1, stage = -1, wipe = false, zone = null
  let palette
  function start(panel, area, switching, theme) {
    const { g,w,h } = panel
    wipe = switching
    age = 0
    stage = -1
    zone = area
    palette = [theme.ink,theme.bg].map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)))
    if (wipe) {
      if (!previous || previous.canvas.width !== w || previous.canvas.height !== h) previous = surface(w,h)
      previous.drawImage(g.canvas,0,0)
      if (area) invert(previous,area,palette)
    }
  }
  function advance(dt) {
    if (age >= .15) return false
    age = Math.min(.15,age+dt)
    const next = wipe ? Math.floor(age/.03) : age >= .095 ? 1 : 0
    if (stage === next) return false
    stage = next
    return true
  }
  function apply(panel) {
    if (age >= .15) return
    if (!wipe) {
      if (zone && age < .095) invert(panel.g, zone, palette)
      return
    }
    const {w,h,g} = panel
    if (stage===0) return g.drawImage(previous.canvas,0,0)
    for (let y=0;y<h;y+=5) {
      const x = Math.min(w,Math.round((age-.025)*8*w/5 + ((y/5)%3-1)*2)*5)
      if (x<w) g.drawImage(previous.canvas,x,y,w-x,5,x,y,w-x,5)
    }
  }
  function reset() { age = 1 }
  return { start, advance, apply, reset,
    get covered() { return wipe && stage === 0 && age < .15 },
    dispose() { reset(); previous = null },
  }
}

function invert(g,[x,y,w,h],palette) {
  const image = g.getImageData(x,y,w,h), data=image.data
  for (let i=0;i<data.length;i+=4) {
    const color = palette[data[i]+data[i+1]+data[i+2] > 360 ? 0 : 1]
    data[i]=color[0]
    data[i+1]=color[1]
    data[i+2]=color[2]
  }
  g.putImageData(image,x,y)
}

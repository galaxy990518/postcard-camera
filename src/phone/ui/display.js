// 每台保留兩個輸出 canvas，換機只改尺寸，貼圖持有的物件不變。
const SCALE = 6
export function surface(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d', { willReadFrequently: true })
}

export function display() {
  const out = surface(1, 1), cell = surface(SCALE, SCALE)
  cell.fillStyle = 'rgba(10,27,51,.11)'
  cell.fillRect(0, SCALE - 1, SCALE, 1)
  cell.fillRect(SCALE - 1, 0, 1, SCALE - 1)
  const grid = out.createPattern(cell.canvas, 'repeat')
  return {
    canvas: out.canvas,
    resize(w, h) {
      out.canvas.width = w * SCALE
      out.canvas.height = h * SCALE
      out.imageSmoothingEnabled = false
      this.panel = panel(w, h)
    },
    show(off) {
      const { width, height } = out.canvas
      out.drawImage(this.panel.g.canvas, 0, 0, width, height)
      if (!off) {
        out.fillStyle = grid
        out.fillRect(0, 0, width, height)
      }
    },
    dispose() {
      out.canvas.width = out.canvas.height = 0
      this.panel = null
    },
  }
}

// 5×7 小字沿用 try/b-draw 的列位元，另畫甲的粗體數字和星期。
const small = {
  '*':'14083e0814', '#':'147f147f14',
  0:'3e5149453e', 1:'00427f4000', 2:'4261514946', 3:'2141454b31', 4:'1814127f10',
  5:'2745454539', 6:'3c4a494930', 7:'0171090503', 8:'3649494936', 9:'064949291e',
  B:'7f49494936',  A:'7e1111117e', C:'3e41414122', D:'7f4141221c', E:'7f49494941', F:'7f09090901',
  H:'7f0808087f', I:'00417f4100', K:'7f08142241', L:'7f40404040', M:'7f020c027f',
  N:'7f0408107f', O:'3e4141413e', P:'7f09090906', R:'7f09192946', S:'4649494931',
  T:'01017f0101', U:'3f4040403f', W:'7f2018207f', '/':'2010080402', ':':'0036360000',
  '-':'0808080808', ' ':'0000000000', '(':'001c224100', ')':'0041221c00',
  日:'007f494949497f00', 月:'403f151515557f00', 一:'0808080808080808', 二:'4042424242424240',
  三:'4149494949494941', 四:'7f4947414f497f00', 五:'41497d4b49794100', 六:'4424140504142444',
}
const bold = {
  0:[28,62,99,103,107,115,99,62,28], 1:[12,28,60,12,12,12,12,63,63],
  2:[62,127,99,3,14,56,96,127,127], 3:[62,127,3,6,28,6,3,127,62],
  4:[6,14,30,54,102,127,127,6,6], 5:[127,127,96,126,63,3,99,127,62],
  6:[30,60,96,126,127,99,99,127,62], 7:[127,127,3,6,12,24,48,48,48],
  8:[62,127,99,99,62,99,99,127,62], 9:[62,127,99,99,127,63,3,30,60],
  ':':[0,0,3,3,0,0,3,3,0],
}
const segments = ['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg']

function panel(w, h) {
  const g = surface(w, h), cache = new Map()
  g.imageSmoothingEnabled = false
  function rect(x, y, width, height, color) {
    g.fillStyle = color
    g.fillRect(Math.round(x), Math.round(y), width, height)
  }
  const dot = (x, y, color) => rect(x, y, 1, 1, color)
  function frame(x, y, width, height, color) {
    rect(x, y, width, 1, color)
    rect(x, y + height - 1, width, 1, color)
    rect(x, y, 1, height, color)
    rect(x + width - 1, y, 1, height, color)
  }
  function text(str, cx, y, color, sx = 1, sy = sx) {
    const letters = Array.from(String(str), c => small[c] || small[' '])
    let x = Math.round(cx - (letters.reduce((n, v) => n + v.length / 2 + 1, -1) * sx) / 2)
    for (const hex of letters) {
      for (let i = 0; i < hex.length; i += 2) {
        const bits = parseInt(hex.slice(i, i + 2), 16)
        for (let j = 0; j < 7; j++) if (bits & (1 << j)) rect(x, y + j * sy, sx, sy, color)
        x += sx
      }
      x += sx
    }
  }

  // 16 格系統字先二值化再上色，保留繁體字的細筆畫。限制姓名長度與快取大小。
  function label(str, cx, y, color, max = w - 4) {
    const chars = Array.from(str)
    const width = c => c.codePointAt(0) < 128 ? 8 : 16
    let span = chars.reduce((sum, c) => sum + width(c), 0)
    if (span > max) {
      while (span + 16 > max && chars.length) span -= width(chars.pop())
      chars.push('…')
      span += 16
    }
    const s = chars.join('')
    if (!s) return
    const key = color + s
    if (!cache.has(key)) {
      const t = surface(span, 16)
      t.font = '16px Unifont,"WenQuanYi Zen Hei Sharp","PingFang TC","Microsoft JhengHei","Noto Sans CJK TC",sans-serif'
      t.textAlign = 'center'
      t.fillStyle = color
      t.fillText(s, t.canvas.width / 2, 14, t.canvas.width)
      const data = t.getImageData(0, 0, t.canvas.width, 16)
      for (let i = 3; i < data.data.length; i += 4) data.data[i] = data.data[i] >= 105 ? 255 : 0
      t.putImageData(data, 0, 0)
      if (cache.size >= 48) cache.clear()
      cache.set(key, t.canvas)
    }
    const bitmap = cache.get(key)
    g.drawImage(bitmap, Math.round(cx - bitmap.width / 2), y)
  }

  function clock(skin, str, cx, y, color, large = false) {
    const s = large ? 3 : 2
    if (skin === 'c') return text(str, cx, y, color, s)
    if (skin === 'a') {
      let x = cx - (str.length * 8 - 6) * s / 2
      for (const c of str) {
        const width = c === ':' ? 2 : 7
        bold[c].forEach((bits, j) => {
          for (let i = 0; i < width; i++) if ((bits >> i) & 1) rect(x + (width - 1 - i) * s, y + j * s, s, s, color)
        })
        x += (width + 1) * s
      }
      return
    }

    // 乙的七段顯示器，轉角各留一格。
    const width = large ? 13 : 12, mid = large ? 11 : 9
    let x = Math.round(cx - ((str.length - 1) * (width + 3) + 3) / 2)
    for (const c of str) {
      if (c === ':') {
        rect(x, y + mid - 5, 3, 3, color)
        rect(x, y + mid + 5, 3, 3, color)
        x += 6
        continue
      }
      for (const seg of segments[c]) {
        if ('agd'.includes(seg)) rect(x + 1, y + 'agd'.indexOf(seg) * mid, width - 2, 3, color)
        else rect(x + ('bc'.includes(seg) ? width - 3 : 0), y + ('ce'.includes(seg) ? mid : 0) + 1, 3, mid + 1, color)
      }
      x += width + 3
    }
  }
  return { w, h, g, dot, rect, frame, text, label, clock }
}

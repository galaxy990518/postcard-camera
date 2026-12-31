// 圖示用 11×11 格手繪。# 深色，+ 副色，* 強調色，o 背光。
export const items = ['相機', '相簿', '信件', '電話', '最愛', '音樂', '月曆', '貪食蛇', '設定']
const icons = [
  '...#####.../...#+++#.../###########/#ooooooo**#/#+oo###ooo#/#+o#+++#oo#/#+o#+o+#oo#/#+o#+++#oo#/#ooo###ooo#/###########/...........',
  '..#########/..#ooooooo#/#########o#/#ooooooo#o#/#o**oooo#o#/#o**oo+o#o#/#oooo+++#o#/#oo+o+++#o#/#o++++++###/#ooooooo#../#########..',
  '.........../###########/##ooooooo##/#o#ooooo#o#/#oo#ooo#oo#/#ooo#o#ooo#/#+oo***oo+#/#o#+***+#o#/#oo#+*+#oo#/###########/...........',
  '.###......./#oo#...##../#+++#....#./#+++#..#..#/#++#....#.#/.#++#.....#/..#++#.##../...#++#++#./....#+++++#/.....#++oo#/......####.',
  '.....#...../....#+#..*./....#+#..../...#+++#.../###++*++###/.#++***++#./..#++*++#../..#+++++#../.#+++#+++#./.#+##.##+#./.#.......#.',
  '...########/...#++++++#/...########/...#......#/...#......#/...#......#/...#....###/.###...#**#/#**#...#**#/#**#....##./.##........',
  '..#.....#../###########/#*#*****#*#/###########/#ooooooooo#/#o#oo#oo#o#/#ooooooooo#/#o#oo#oo#o#/#ooooooooo#/###########/...........',
  '.....##..../.....#...../..#######../.#+oooooo#./#oo#oooooo#/#o###ooo*o#/#oo#ooo*oo#/#ooo###ooo#/#++#...#++#/.##.....##./...........',
  '....###..../.##.#+#.##./.#*#+++#*#./..#++#++#../##++#o#++##/#+##ooo##+#/##++#o#++##/..#++#++#../.#*#+++#*#./.##.#+#.##./....###....',
].map(s => s.split('/'))

export function icon(p, i, cx, cy, t, scale = 2) {
  const colors = { '#': t.ink, '+': t.mid, '*': t.hot, o: t.bg }
  const x = cx - Math.floor(11 * scale / 2), y = cy - Math.floor(11 * scale / 2)
  icons[i].forEach((row, j) => {
    for (let k = 0; k < row.length; k++) {
      const c = colors[row[k]]
      if (c) p.rect(x + k * scale, y + j * scale, scale, scale, c)
    }
  })
}

export function sparkle(p, x, y, size, color) {
  p.rect(x - size, y, size * 2 + 1, 1, color)
  p.rect(x, y - size, 1, size * 2 + 1, color)
  if (size > 2) p.rect(x - 1, y - 1, 3, 3, color)
}

const tau = Math.PI * 2
export function ring(p, x, y, r, color, dash = false, phase = 0) {
  const n = r * 8
  for (let i = 0; i < n; i++) {
    if (dash && (i + phase) % 12 < 6) continue
    const a = tau * i / n
    p.dot(x + r * Math.cos(a), y + r * Math.sin(a), color)
  }
}

// 地球自轉，經緯線只畫朝向觀眾的半面。衛星在背面時由球體遮住。
export function globe(p, cx, cy, r, t, f) {
  const line = t.mid, period = 48, angle = f * tau / period
  const orbit = (a, satellite) => {
    const u = r * (r < 20 ? 1.45 : 1.73) * Math.cos(a), v = r * .46 * Math.sin(a)
    if (v < 0 && u * u + v * v < (r + 1) ** 2) return
    const x = Math.round(cx + u * .93 + v * .36), y = Math.round(cy - u * .36 + v * .93)
    if (satellite) {
      const s = r < 20 ? 1 : 2
      p.rect(x - s - 1, y - s - 1, s * 2 + 3, s * 2 + 3, t.bg)
      p.rect(x - s, y - s, s * 2 + 1, s * 2 + 1, t.hot)
      if (s > 1) p.dot(x - 1, y - 1, t.bg)
    } else p.dot(x, y, t.hot)
  }
  const project = (x, y, z) => {
    if (z * .96 - y * .28 < 0) return
    const v = y * .96 + z * .28
    p.dot(cx + r * (x * .97 - v * .24), cy + r * (v * .97 + x * .24), line)
  }
  for (let i = 0; i < r * 8; i++) {
    const a = Math.PI * (i / (r * 8) - .5)
    for (let j = 0; j < 10; j++) {
      const b = j * tau / 10 + angle
      project(Math.sin(b) * Math.cos(a), Math.sin(a), Math.cos(b) * Math.cos(a))
    }
    for (let j = -2; j <= 2; j++) {
      const lat = j * .49
      project(Math.sin(a * 2) * Math.cos(lat), Math.sin(lat), Math.cos(a * 2) * Math.cos(lat))
    }
  }
  ring(p, cx, cy, r, line)
  for (let i = 0; i < r * 14; i++) orbit(tau * i / (r * 14), false)
  orbit(angle, true)
}

const wing = [
  '.........####', '.......##ooo#', '......#+oo++#', '..#..#++o+++#',
  '.#..#+++++++#', '#..#+++**++#.', '..#+++**++#..', '.#+++++++#...',
  '#+++++###....', '#++###++#....', '###++++++#...', '.#++**+++#...',
  '..#++**++#...', '..#++++o#....', '...#++o#.....', '....###......',
]
const mini = ['..##.', '.#oo#', '#ooo#', 'o###.', '##o#.', '#oo#.', '.##..']
const folds = [0, 1, 3, 1, 0, 0, 0, 0]
export const miniFold = f => Math.floor(folds[f % 8] / 2)
export function butterfly(p, cx, cy, t, f, little = false) {
  const rows = little ? mini : wing, s = little ? 1 : 2
  const fold = little ? miniFold(f) : 2 + folds[f % 8]
  const colors = { '#': t.ink, o: t.bg, '+': t.blue, '*': t.hot }
  for (const side of [-1, 1]) {
    rows.forEach((row, j) => {
      const width = row.length - fold
      for (let i = 0; i < width; i++) {
        const color = colors[row[Math.round(i * (row.length - 1) / (width - 1))]]
        if (color) p.rect(cx + side * (i + 1) * s, cy + (j - (little ? 3 : 8)) * s, s, s, color)
      }
    })
  }
  p.rect(cx, cy - 2 * s, s, 6 * s, t.ink)
  p.rect(cx, cy - 4 * s, s, s, t.ink)
}

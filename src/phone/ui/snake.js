const vectors = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] }
const recordKey = 'postcard-camera:snake:best'
export const cols = 16, rows = 12

export function createSnake() {
  let best = 0
  try { best = Number(localStorage.getItem(recordKey)) || 0 } catch { /* 無痕模式只記本次 */ }
  const game = { best }
  function reset() {
    Object.assign(game, {
      phase: 'ready', score: 0, food: 6 * cols + 10,
      body: [6,5,4,3].map(x => 6 * cols + x), direction: 'right', turns: [], elapsed: 0,
    })
  }
  function toggle() {
    if (game.phase === 'over') reset()
    game.phase = game.phase === 'playing' ? 'paused' : 'playing'
  }
  function steer(dir) {
    if (!Object.hasOwn(vectors, dir)) return false
    if (game.phase === 'over') reset()
    const [dx,dy] = vectors[dir]
    if (game.phase === 'ready' && dir === 'left') game.body.reverse()
    else {
      const prev = game.turns.at(-1) ?? game.direction
      const [x,y] = vectors[prev]
      if (dx === -x && dy === -y) return false
    }
    game.phase = 'playing'
    // 一步只消化一個轉向，快速連滑可以預排下一個彎。
    if (dir !== (game.turns.at(-1) ?? game.direction) && game.turns.length < 2) game.turns.push(dir)
    return true
  }
  function tick(dt, score) {
    if (game.phase !== 'playing') return false
    const step = Math.max(.115, .27 - game.score * .009)
    game.elapsed += Math.min(.4,dt)
    if (game.elapsed < step) return false
    game.elapsed %= step
    game.direction = game.turns.shift() ?? game.direction
    const [dx,dy] = vectors[game.direction]
    const x = game.body[0] % cols + dx, y = Math.floor(game.body[0] / cols) + dy
    const next = y * cols + x, eats = next === game.food
    if (x < 0 || x >= cols || y < 0 || y >= rows || game.body.slice(0,-1).includes(next)) {
      game.phase = 'over'
      return true
    }
    game.body.unshift(next)
    if (!eats) game.body.pop()
    else {
      game.score++
      if (game.score > game.best) {
        game.best = game.score
        try { localStorage.setItem(recordKey, String(game.best)) } catch { /* 保留記憶體中的紀錄 */ }
      }
      score(game.score)
      const free = []
      for (let i = 0; i < rows * cols; i++) if (!game.body.includes(i)) free.push(i)
      if (!free.length) game.phase = 'over'
      game.food = free[Math.floor(Math.random()*free.length)]
    }
    return true
  }
  reset()
  return Object.assign(game, { reset, steer, toggle, tick })
}

// 分段工作：把準備背景這種久的事寫成 function*，每個 yield 之間都很短
// 平常趁空檔一段一段做；使用者等不及時 finish() 一次做完
export function job(gen) {
  let done = false, value
  const step = () => { if (done) return null; const r = gen.next(); if (r.done) { done = true; value = r.value } return r.value }
  return { get done() { return done }, step, finish() { while (!done) step(); return value } }
}
const gap = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0))) // 這一格畫完之後
// yield 出 Promise 就等它（例如顯示卡在編譯著色器）；每一格最多用 budget 毫秒
export async function pace(j, stop, budget = 5) {
  while (!j.done) {
    await gap(); if (stop()) return
    const t = performance.now(); let r
    do { r = j.step() } while (!j.done && !r?.then && performance.now() - t < budget)
    if (r?.then) await r
  }
}

// 相簿的存放處：IndexedDB，只在這台裝置的瀏覽器裡。小圖和原圖分開放，開相簿時只讀小圖
// 無痕模式、空間不夠或瀏覽器不給存時，改放記憶體，當次仍看得到
const NAME = 'postcard-camera', ask = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })

export function createStore(onLate) {
  const spare = new Map() // id → 原圖，存不進瀏覽器的才放這裡
  let db = null, late = false, closed = false
  const opening = new Promise((ok, no) => {
    const r = indexedDB.open(NAME, 1) // 有些瀏覽器會直接丟錯，會變成這個 Promise 失敗
    r.onupgradeneeded = () => { r.result.createObjectStore('cards', { keyPath: 'id' }); r.result.createObjectStore('full') }
    r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error ?? new Error('blocked'))
  }).then((d) => { if (closed) return d.close(); db = d; d.onversionchange = () => { d.close(); db = null }; d.onclose = () => { db = null }; if (late) onLate?.() }, () => {})
  // 有的瀏覽器會一直不回應，所以只等一陣子。分四小段等：網頁剛載入時程式會卡住好幾秒，那段不能算進去
  const patience = (async () => { for (let i = 0; i < 4; i++) await new Promise((ok) => setTimeout(ok, 1200)); late = !db })()
  const ready = Promise.race([opening, patience])
  const run = async (kind, f) => {
    await ready; if (!db) throw new Error('沒有 IndexedDB')
    const t = db.transaction(['cards', 'full'], kind), end = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error ?? new Error('abort')) })
    end.catch(() => {}); const v = await f(t.objectStore('cards'), t.objectStore('full')); await end; return v
  }
  return {
    all: () => run('readonly', (cards) => ask(cards.getAll())).catch(() => []),
    // 回傳有沒有真的存進瀏覽器
    async put(card, blob) {
      try { await run('readwrite', (cards, full) => { cards.put(card); full.put(blob, card.id) }); spare.delete(card.id); return true } catch { spare.set(card.id, blob); return false }
    },
    async full(id) { return spare.get(id) ?? run('readonly', (_, full) => ask(full.get(id))).catch(() => null) },
    async remove(id) { spare.delete(id); await run('readwrite', (cards, full) => { cards.delete(id); full.delete(id) }).catch(() => {}) },
    close() { closed = true; db?.close(); db = null },
  }
}

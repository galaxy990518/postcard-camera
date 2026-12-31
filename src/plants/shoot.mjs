// 植物分頁的測試腳本：一個瀏覽器依序拍完就關。
// node src/plants/shoot.mjs shots hero:orchard front:orchard:plants "hero:orchard:all:80,340,860,560"   → 角度:主題[:plants|all][:裁切 x,y,w,h]
// node src/plants/shoot.mjs set orchard island     → 同一頁拍完 hero、轉到左右側、手機直式
// node src/plants/shoot.mjs tap orchard   → 點花、點果實的連續圖
// node src/plants/shoot.mjs burst   → 印出明信片時的花瓣：數值檢查＋小尺寸連續圖（只有植物）
// node src/plants/shoot.mjs cover   → 相機零件、按鈕、色票有沒有被花遮到（橫式和直式）
// node src/plants/shoot.mjs motion orchard   → 掃過前、推開、回彈、停住的連續圖＋數值檢查
// THEMES=orchard,y2k 只跑這幾套（check、cover、burst、fps）
// node src/plants/shoot.mjs all "check@y2k" "cover@orchard,y2k" "look y2k mid:0"   → 只開一個瀏覽器和一個網站，最多四項同時跑（@ 後面是主題）。量速度（fps）要單獨跑
import { spawn } from 'node:child_process'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { mkdirSync, rmSync, readFileSync } from 'node:fs'
const [mode = 'shots', ...args] = process.argv.slice(2), t0 = Date.now(), out = '輸出/植物', cacheDir = 'node_modules/.vite-plants' // 固定一份，重跑才不用重新打包 three；一次只跑一個
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a)
const root = process.env.ROOT ?? process.cwd() // ROOT：量一份固定的網站副本，別的分頁改檔時才不會互相干擾
const { WS, BASE } = process.env // all 模式開的子程式：接到同一個瀏覽器和網站
const server = WS ? null : await createServer({ root, optimizeDeps: { entries: ['index.html'] }, server: { port: 0, hmr: false, watch: null, fs: { strict: false } }, logLevel: 'error', cacheDir: process.cwd() + '/' + cacheDir }); await server?.listen(); const base = BASE ?? `http://localhost:${server.httpServer.address().port}/`
const chrome = { executablePath: '/usr/bin/google-chrome', args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'], env: { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: '/usr/lib/wsl/lib' } }
if (mode === 'all') {
  const host = await chromium.launchServer(chrome), jobs = [...args]; let bad = 0
  const work = async () => { for (let job; (job = jobs.shift());) { const [cmd, ...rest] = job.split(' '), [name, themes] = cmd.split('@'); await new Promise((done) => { let text = ''; const c = spawn(process.execPath, [process.argv[1], name, ...rest], { env: { ...process.env, WS: host.wsEndpoint(), BASE: base, CLEAN: '', ...(themes ? { THEMES: themes } : {}) } }); c.stdout.on('data', (d) => (text += d)); c.stderr.on('data', (d) => (text += d)); c.on('close', (n) => { bad ||= n; log(`【${job}】${n ? '失敗' : '完成'}\n${text}`); done() }) }) } }
  try { await Promise.all([1, 2, 3, 4].map(work)) } finally { await host.close(); await server.close() }
  process.exit(bad ? 1 : 0)
}
const browser = WS ? await chromium.connect(WS) : await chromium.launch(chrome), ids = (process.env.THEMES ?? 'orchard,island,sunset,y2k').split(',')
let code = 0; mkdirSync(out, { recursive: true })
const [W, H] = (process.env.SIZE ?? '1120x630').split('x').map(Number)
const page = await browser.newPage({ viewport: { width: W, height: H } })
page.on('console', (m) => { if (m.type() === 'error') { console.error('網頁錯誤：', m.text()); code = 1 } }); page.on('pageerror', (e) => { console.error('網頁錯誤：', e.message); code = 1 })
const open = async (what, q) => { await page.goto(`${base}${what === 'plants' ? 'dev/plants.html' : 'index.html'}?${q}`, { timeout: 90000, waitUntil: 'commit' }); await Promise.race([page.waitForFunction('window.__ready', null, { timeout: 50000 }), new Promise((_, no) => page.once('pageerror', no)), new Promise((_, no) => page.once('response', function f(r) { r.status() >= 500 ? no(new Error('載入失敗 ' + r.url())) : page.once('response', f) }))]); await page.evaluate(() => document.querySelector('#load')?.remove()); log('開好', q) }
// 數值檢查用的空白頁：只載入植物模組，不受其他分頁影響
const blank = async () => { const url = base; await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><link rel=icon href=data:,>' })); await page.goto(url + 'blank') }
const snap = async (name, clip) => { await page.screenshot({ path: `${out}/${name}.png`, timeout: 90000, ...(clip ? { clip } : {}) }); log(name) }
try {
  if (mode === 'shots') {
    let last = ''
    for (const a of args) {
      const [view, theme, what = 'all', crop, t = '1'] = a.split(':'), key = `${view}:${theme}:${what}:${t}`
      const same = last && [view, what, t].join() === last.split(':').filter((_, i) => i !== 1).join()
      if (key !== last) { // 同角度只換主題：點色票，不重開頁面（也等於測了切換）
        if (same) { log('換主題', theme, await page.evaluate(async (id) => { document.querySelector(`#ui .pc-themes input[value="${id}"]`).click(); const a = performance.now(); window.__step(3); return { 主題: document.documentElement.dataset.theme, 毫秒: Math.round(performance.now() - a) } }, theme)) }
        else await open(what, `view=${view}&theme=${theme}&t=${t}`)
      }
      last = key
      const c = crop && crop.split(',').map(Number); await snap(`${view}_${theme}${what === 'plants' ? '_只有植物' : ''}${c ? `_局部${c[0]}-${c[1]}` : ''}`, c && { x: c[0], y: c[1], width: c[2], height: c[3] })
    }
    if (process.env.STATS) { if (!args.length) await blank(); log(JSON.stringify(await page.evaluate(async () => { const { createPlants } = await import('/src/plants/index.js'), p = createPlants(), r = {}; for (const id of ['orchard', 'island', 'sunset', 'y2k']) { const t = performance.now(); p.setTheme(id); const ms = Math.round(performance.now() - t), q = {}; for (const l of ['mid', 'low']) { p.setQuality?.(l); q[l] = p.stats().triangles } p.setQuality?.('high'); r[id] = JSON.stringify({ ...p.stats(), ...q, 建立毫秒: ms }) } p.dispose(); return r }), null, 1)) }
  } else if (mode === 'set') {
    await open('all', `view=hero&theme=${args[0]}&t=1`)
    const tick = (s) => page.evaluate((s) => window.__step(s), s), spin = async (yaw) => { const k = 2.6 * Math.max(1, W / H * 0.7); await page.evaluate(([d]) => { window.__down(0.98, 0.9); window.__move(0.98 + d, 0.9); window.__step(1 / 60) }, [yaw / k]) }
    for (const [i, theme] of args.entries()) {
      if (i) { await page.evaluate((id) => document.querySelector(`#ui .pc-themes input[value="${id}"]`).click(), theme); await tick(2.6) }
      if (process.env.ONLY !== 'side') await snap(`二_${theme}_hero`)
      if (process.env.ONLY !== 'hero') {
        await spin(Math.PI / 2 + 0.42); await snap(`二_${theme}_left`); await page.evaluate(() => window.__up()); await spin(-Math.PI); await snap(`二_${theme}_right`); await spin(Math.PI / 2 - 0.42); await page.evaluate(() => { window.__up(); window.__pointer(9, 9) })
        const size = async (width, height) => { await page.setViewportSize({ width, height }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))) }
        await size(390, 844); await tick(6); await snap(`二_${theme}_直式`); await size(W, H); await tick(0.02)
      }
    }
    log(JSON.stringify(await page.evaluate('window.__info()')))
  } else if (mode === 'look') { // 細緻度和近看：look orchard high:0 mid:0 low:0 high:1（:1＝推近）；改前用 old=1，或 old=輸出/植物 底下的資料夾名
    const old = args.find((a) => a.startsWith('old='))?.slice(4), [theme, ...list] = args.filter((a) => !a.startsWith('old=')); if (old) process.env.OLD = old; if (process.env.OLD) await page.route('**/src/plants/index.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: `export * from '/${encodeURI(out)}/${process.env.OLD === '1' ? '改前程式' : encodeURI(process.env.OLD)}/index.js'` }))
    await open('all', `theme=${theme}&t=1`)
    for (const a of list) {
      const [q, near] = a.split(':'); await page.evaluate(([q, near]) => { window.__quality(q); window.__dolly.set(near) }, [q, +near]); for (let i = 0; i < 4; i++) { await page.evaluate(() => window.__step(0.5)); await page.waitForTimeout(250) } await page.evaluate(() => window.__step(1))
      await snap(`四_${theme}_${process.env.OLD ? (process.env.OLD === '1' ? '改前' : process.env.OLD) : q}${+near ? '_推近' : ''}`)
    }
  } else if (mode === 'grow') { // 開場連續圖（小尺寸）
    await page.setViewportSize({ width: 640, height: 360 }); await page.route('**/src/plants/index.js*', (r) => (r.request().url().includes('real') ? r.continue() : r.fulfill({ contentType: 'text/javascript', body: `import * as N from '/src/plants/index.js?real'; export const createPlants = (o) => (window.__plants = N.createPlants(o))` }))); await open('all', `theme=${args[0] ?? 'orchard'}&t=1`); await page.evaluate(() => { window.__pointer(9, 9); window.__plants.grow() }); let t = 0
    for (const s of [0.15, 0.35, 0.6, 0.9, 1.35, 1.8]) { await page.evaluate((d) => window.__step(d), s - t); t = s; await snap(`四_開場_${args[0] ?? 'orchard'}_${s.toFixed(2)}`) }
  } else if (mode === 'tap') {
    const theme = args[0] ?? 'orchard'; await open('all', `view=hero&theme=${theme}&t=1`)
    const at = args[1] ? JSON.parse(args[1]) : [[-0.42, -0.2], [-0.29, -0.55]]
    for (const [k, [x, y]] of at.entries()) {
      await snap(`二_點_${theme}_${k + 1}a前`); await page.evaluate(([x, y]) => { window.__down(x, y); window.__up(); window.__pointer(9, 9) }, [x, y])
      for (const [n, s] of [['b彈起', 0.12], ['c掉落', 0.55], ['d飄落', 1.1]]) { await page.evaluate((s) => window.__step(s), s); await snap(`二_點_${theme}_${k + 1}${n}`) }
      await page.evaluate(() => window.__step(4))
    }
  } else if (mode === 'fps') { // 同一頁輪流量每格毫秒（畫完才算）：fps 沒有 改前 high mid low。改前＝輸出/植物/改前程式
    const vs = args.length ? args : ['沒有', '改前', 'high', 'mid', 'low'], [w, h] = (process.env.SIZE ?? '1574x807').split('x').map(Number), rounds = Number(process.env.ROUNDS ?? 7); await page.setViewportSize({ width: w, height: h })
    await page.route('**/src/plants/index.js*', (r) => (r.request().url().includes('real') ? r.continue() : r.fulfill({ contentType: 'text/javascript', body: `
      const { MeshBasicMaterial: Flat } = await import('/src/plants/three.test.js')
      const N = await import('/src/plants/index.js?real')${vs.includes('改前') ? `, O = await import('/${encodeURI(out)}/改前程式/index.js')` : ', O = null'}
      export function createPlants(o) {
        const now = N.createPlants(o), old = O?.createPlants(o); let cur = now, theme
        window.__r = o.renderer; window.__use = (v) => { cur = v === '改前' ? old : now; if (old) { if (!old.group.parent) now.group.parent.add(old.group); old.group.visible = v === '改前' } now.group.visible = v !== '沒有' && v !== '改前'; window.__idle = v === '不動'; if (!/^(改前|沒有|mid|low)$/.test(v)) now.setQuality?.('high'); cur.setTheme(theme); if (/^(high|mid|low)$/.test(v)) now.setQuality?.(v); cur.group.traverse((m) => { if (m.isMesh) { m.userData.cs ??= m.castShadow; m.castShadow = v !== '沒影子' && m.userData.cs; if (m.material.userData.cc === undefined) m.material.userData.cc = m.material.clearcoat; const M = m.material, u = M.userData; if (u.b === undefined) u.b = M.bumpMap; m.material.clearcoat = v === '沒亮層' || v === '全省' ? 0 : u.cc; const bm = v === '沒凹凸' || v === '全省' ? null : u.b; if (M.bumpMap !== bm) { M.bumpMap = bm; M.needsUpdate = true } m.receiveShadow = v !== '不收影子'; if (v === '純色') { m.userData.m ??= m.material; m.material = (window.__flat ??= new Flat({ color: '#3a3' })) } else if (m.userData.m) m.material = m.userData.m } }) }
        return new Proxy(now, { get: (t, k) => k === 'setTheme' ? (id) => { theme = id; cur.setTheme(id) } : k === 'update' ? (...a) => { if (old) old.group.position.copy(now.group.position); cur.group.updateMatrixWorld(true); if (window.__idle) return; cur.update(...a) } : typeof cur[k] === 'function' && k !== 'group' ? cur[k].bind(cur) : t[k] })
      }` })))
    if (process.env.LIVE) { // 真的每秒張數（瀏覽器上限 60），再連續切換細緻度看會不會頓、會不會漏記憶體
      await open('all', 'theme=orchard&still&quality=high'); await page.waitForTimeout(5000)
      for (const id of [...ids.slice(1), ids[0]]) log(id, await page.evaluate(async ([id, vs, rounds]) => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms)), t = {}; document.querySelector(`#ui .pc-themes input[value="${id}"]`)?.click(); await wait(1500)
        for (let k = 0; k < rounds; k++) for (const v of k % 2 ? [...vs].reverse() : vs) { window.__quality('high'); window.__use(v); await wait(300); const n = await new Promise((done) => { let n = 0; const a = performance.now(), f = () => { const d = performance.now() - a; if (d > 900) done(n / d * 1000); else { n++; requestAnimationFrame(f) } }; requestAnimationFrame(f) }); (t[v] ??= []).push(Math.round(n)) }
        return vs.map((v) => `${v} ${t[v].sort((a, b) => a - b)[t[v].length >> 1]} 張（${t[v].join('、')}）`).join('｜') + ` 畫質 ${window.__info().quality}`
      }, [id, vs, Number(process.env.ROUNDS ?? 5)]))
      log('切換', JSON.stringify(await page.evaluate(async (ids) => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms)), m = () => ({ ...window.__r.info.memory, 著色器: window.__r.info.programs.length }), out = {}
        let worst = 0, last = performance.now(), on = true; const f = (n) => { worst = Math.max(worst, n - last); last = n; if (on) requestAnimationFrame(f) }; requestAnimationFrame(f)
        const lap = async (name) => { worst = 0; let theme = 0, q1 = 0; for (const id of ids) { document.querySelector(`#ui .pc-themes input[value="${id}"]`)?.click(); await wait(500); theme = Math.max(theme, worst); worst = 0; for (const q of ['mid', 'low', 'high']) { window.__use(q); await wait(350) } q1 = Math.max(q1, worst); worst = 0 } out[name] = { ...m(), 換主題最久一格: Math.round(theme), 換畫質最久一格: Math.round(q1) } }
        await lap('第一輪'); await lap('第二輪'); await lap('第三輪'); await wait(7500); out['停 7 秒後'] = m(); await lap('放掉後再換一輪'); on = false; return out
      }, ids)))
    } else {
    await open('all', 'theme=orchard&t=0.1'); log(await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) }))
    for (const id of ids) log(id, await page.evaluate(async ([id, vs, rounds]) => {
      document.querySelector(`#ui .pc-themes input[value="${id}"]`)?.click()
      const gl = document.querySelector('#app canvas').getContext('webgl2'), px = new Uint8Array(4), end = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), t = {}, tri = {}, mid = (a) => a.sort((x, y) => x - y)[a.length >> 2] // 取較快的四分位數：別的程式插進來只會變慢，不會變快
      for (let k = 0; k < rounds; k++) for (const v of k % 2 ? [...vs].reverse() : vs) { window.__use(v); if (!k) window.__step(0.5); for (let i = 0; i < 2; i++) { window.__step(1 / 60); end() } for (let i = 0; i < 9; i++) { const a = performance.now(); window.__step(1 / 60); end(); (t[v] ??= []).push(performance.now() - a) } const f = window.__info(); tri[v] = `${Math.round(f.triangles / 1000)}k 面、${f.calls} 次` }
      return vs.map((v) => `${v} ${mid(t[v]).toFixed(1)}毫秒（${tri[v]}）`).join('｜')
    }, [id, vs, rounds]))
    }
  } else if (mode === 'swap') { // 換主題最久一格：不釋放、釋放，各開一次頁面。每次停 1.6 秒再換（釋放等待縮成 1 秒）
    for (const [name, sec] of [['不釋放', 0], ['釋放', 1]]) {
      await page.unroute('**/src/plants/index.js*'); await page.route('**/src/plants/index.js*', async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('idle = 6', `idle = ${sec}`) }) })
      await open('all', `theme=${ids[0]}&still&quality=high`); await page.waitForTimeout(2500)
      log(name, JSON.stringify(await page.evaluate(async (ids) => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {}; let worst = 0, last = performance.now(), on = true; const f = (n) => { worst = Math.max(worst, n - last); last = n; if (on) requestAnimationFrame(f) }; requestAnimationFrame(f)
        for (let k = 1; k <= ids.length * 3; k++) { const id = ids[k % ids.length]; worst = 0; document.querySelector(`#ui .pc-themes input[value="${id}"]`)?.click(); await wait(1600); (out[id] ??= []).push(Math.round(worst)) } on = false; return out
      }, ids)))
    }
  } else if (mode === 'load') { // 打開到第一畫面幾秒（輪流）；PROF=1 改看換到最後一套時，時間花在哪個檔案
    const t = {}; for (const id of process.env.PROF ? ids.slice(0, 1) : [...ids, ...[...ids].reverse()]) { const a = Date.now(); await open('all', `theme=${id}&still&quality=high`); (t[id] ??= []).push(+((Date.now() - a) / 1000).toFixed(1)) }
    log('載入秒數（含開發伺服器）', JSON.stringify(t)); if (process.env.PROF) { const c = await page.context().newCDPSession(page), go = async (id) => { await page.evaluate((id) => document.querySelector(`#ui .pc-themes input[value="${id}"]`)?.click(), id); await page.waitForTimeout(1800) }
    await go(ids[0]); await go(ids.at(-1)); await go(ids[0]); await c.send('Profiler.enable'); await c.send('Profiler.start'); await go(ids.at(-1)); const { profile: P } = await c.send('Profiler.stop')
    const by = {}, node = new Map(P.nodes.map((n) => [n.id, n])), up = new Map(); for (const n of P.nodes) for (const k of n.children ?? []) up.set(k, n.id)
    P.samples.forEach((s, i) => { let n = s, who = null; while (n && !who) { const f = node.get(n).callFrame; who = /src\/(plants|camera|world|postcard)\/[\w.]+/.exec(f.url)?.[0]; if (!who && n === s && /idle|program/.test(f.functionName)) who = f.functionName; n = up.get(n) } who ??= '其他（three、瀏覽器）'; by[who] = (by[who] ?? 0) + P.timeDeltas[i] / 1000 })
    log('換主題 1.8 秒內花的毫秒', JSON.stringify(Object.fromEntries(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => [k, Math.round(v)])))) }
  } else if (mode === 'diff') { // 兩張圖差多少：diff 四_orchard_high:四_orchard_改前
    await blank()
    for (const pair of args) log(pair, JSON.stringify(await page.evaluate(async (list) => {
      const px = []; for (const b of list) { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d', { willReadFrequently: true }); c.drawImage(i, 0, 0); px.push(c.getImageData(0, 0, i.width, i.height).data) }
      let most = 0, n = 0; for (let k = 0; k < px[0].length; k += 4) { const d = Math.max(...[0, 1, 2].map((j) => Math.abs(px[0][k + j] - px[1][k + j]))); most = Math.max(most, d); if (d > 2) n++ } return { 最大色差: most, '差超過2的像素%': +(n / px[0].length * 400).toFixed(3) }
    }, pair.split(':').map((n) => readFileSync(`${out}/${n}.png`).toString('base64')))))
  } else if (mode === 'burst') {
    await blank()
    const r = await page.evaluate(async (ids) => {
      const THREE = await import('/node_modules/three/build/three.module.js'), { createPlants } = await import('/src/plants/index.js'), out = {}, off = new THREE.Vector2(9, 9), ray = new THREE.Ray()
      for (const id of ids) {
        const A = createPlants(), B = createPlants(), rig = new THREE.Group(); rig.rotation.set(0.27, -0.42, -0.12); rig.position.set(-0.2, -0.2, 0); rig.scale.setScalar(0.94)
        for (const p of [A, B]) { p.group.position.set(0.2, -0.04, 0.7); rig.add(p.group); p.setTheme(id) } rig.updateMatrixWorld(true)
        let time = 0, peak = 0, bad = 0, last = 0; const m = new THREE.Matrix4(), s = new THREE.Vector3(), v = new THREE.Vector3()
        const diff = () => { const b = B.debug().flat(); return Math.max(...A.debug().flat().map((x, k) => Math.abs(x - b[k]))) }
        const run = (sec) => { for (let t = 0; t < sec - 1e-6; t += 1 / 60) { time += 1 / 60; for (const p of [A, B]) { p.setPointer(ray, off); p.update(1 / 60, time) } const d = diff(); if (!Number.isFinite(d)) bad++; peak = Math.max(peak, d) } }
        const cloud = () => { const fallMesh = A.group.children.find((o) => o.isInstancedMesh), a = []; for (let i = 0; i < fallMesh.count; i++) { fallMesh.getMatrixAt(i, m); v.setFromMatrixPosition(m); if (s.setFromMatrixColumn(m, 0).length() > 1e-3) a.push(v.clone()) } const c = a.reduce((x, y) => x.add(y), new THREE.Vector3()).divideScalar(a.length); return { 片數: a.length, 散開半徑: +(a.reduce((x, y) => x + y.distanceTo(c), 0) / a.length).toFixed(2), 平均高度: +c.y.toFixed(2) } }
        run(1); const n = A.burst(); run(0.25); const c1 = cloud(); run(0.75); const c2 = cloud(); run(1.5); const c3 = cloud(); const swing = peak; run(4); const left = A.falling(), rest = diff()
        A.burst(); A.burst(); A.burst(); const most = A.falling(); run(0.5); const wild = Math.max(...A.debug().flat().map(Math.abs)); run(7)
        out[id] = { 掉幾片: n, '0.25秒': c1, '1秒': c2, '2.5秒': c3, 花晃多大: +swing.toFixed(3), '6.5秒後剩幾片': left, '6.5秒後殘留晃動': +rest.toFixed(4), 連叫三次空中幾片: most, 連叫三次最大彎曲: +wild.toFixed(2), 最後剩幾片: A.falling(), 壞值: bad }
        A.dispose(); B.dispose()
      }
      return out
    }, ids); for (const [k, x] of Object.entries(r)) console.log(k, JSON.stringify(x))
    // 連續圖：自己搭一個最小場景，只畫植物，不必等整個首頁
    await page.setViewportSize({ width: 640, height: 400 })
    await page.evaluate(async (id) => {
      const THREE = await import('/src/plants/three.test.js'), { createPlants } = await import('/src/plants/index.js')
      const g = new THREE.WebGLRenderer({ antialias: true }); g.setSize(640, 400); g.toneMapping = THREE.NeutralToneMapping; document.body.style.margin = 0; document.body.append(g.domElement)
      const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(32, 1.6, 0.1, 100), rig = new THREE.Group(), p = createPlants(), sun = new THREE.DirectionalLight('#fff1d6', 3.3); eye.position.z = 9; sun.position.set(-3.6, 5.6, 6.6); scene.background = new THREE.Color('#ffa50a')
      rig.rotation.set(0.27, -0.42, -0.12); rig.position.set(0.3, -0.1, 0); rig.scale.setScalar(0.94); p.group.position.set(0.2, -0.04, 0.7); rig.add(p.group); scene.add(rig, sun, new THREE.HemisphereLight('#fff0d0', '#ff8a00', 2.2)); p.setTheme(id)
      let time = 0; const off = new THREE.Vector2(9, 9), ray = new THREE.Ray(); window.__p = p
      window.__go = (s) => { for (let i = 0; i < Math.round(s * 60); i++) { time += 1 / 60; rig.updateMatrixWorld(true); p.setPointer(ray, off); p.update(1 / 60, time) } g.render(scene, eye) }; window.__go(1)
    }, ids[0])
    await snap(`三_印出_${ids[0]}_1前`); await page.evaluate(() => { window.__p.burst() })
    for (const [n, s] of [['2噴出', 0.2], ['3散開', 0.4], ['4飄落', 1], ['5快落完', 1.8]]) { await page.evaluate((s) => window.__go(s), s); await snap(`三_印出_${ids[0]}_${n}`) }
  } else if (mode === 'cover') {
    await blank()
    console.log(JSON.stringify(await page.evaluate(async (ids) => {
      const THREE = await import('/node_modules/three/build/three.module.js'), { createPlants } = await import('/src/plants/index.js'), out = {}
      const P = (x, y, z) => new THREE.Vector3(x, y, z), rect = (cx, cy, w, h, z) => { const a = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) a.push(P(cx + i / 4 * w, cy + j / 4 * h, z)); return a }
      const drum = (x, r, h) => { const a = []; for (let i = 0; i < 24; i++) for (const y of [1.2, h]) a.push(P(x + Math.cos(i / 24 * 6.283) * r, y, Math.sin(i / 24 * 6.283) * r)); return a }, slot = []; for (let i = 0; i <= 12; i++) slot.push(P(-0.02 + i / 12 * 1.62, 1.2, 0))
      const ring = []; for (let i = 0; i < 72; i++) for (const [r, zz] of [[0.77, 1], [0.87, 0.85], [0.96, 0.69]]) ring.push(P(0.2 + Math.cos(i / 72 * 6.283) * r, -0.04 + Math.sin(i / 72 * 6.283) * r, zz))
      const parts = { 快門鈕: drum(-1.27, 0.24, 1.38), 轉盤: drum(-0.47, 0.29, 1.37), 觀景窗: rect(1.13, 0.86, 0.38, 0.29, 0.56), 閃光燈: rect(1.625, 0.86, 0.44, 0.29, 0.56), 出紙口: slot, 手腕繩接點: rect(2.05, 0.7, 0.16, 0.16, 0), 金屬環: ring }
      for (const id of ids) {
        const p = createPlants(), rig = new THREE.Group(); p.group.position.set(0.2, -0.04, 0.7); rig.add(p.group); p.setTheme(id); out[id] = { ...p.stats() }
        for (const [name, w, h, fov, z, sc, x, ui] of [['橫式', 1600, 900, 28, 9, 0.94, -0.2, { 按鈕: [40, 762, 403, 860], 色票: [1345, 776, 1565, 846] }], ['直式', 390, 844, 48, 11, 0.8, -0.12, { 按鈕: [18, 778, 193, 827], 色票: [246, 780, 377, 826] }]]) {
          const eye = new THREE.PerspectiveCamera(fov, w / h, 0.1, 200); eye.position.z = z; eye.updateMatrixWorld(); rig.scale.setScalar(sc); rig.rotation.set(0.27, -0.42, -0.12)
          const cell = w > 1000 ? 5 : 3, cw = Math.ceil(w / cell), ch = Math.ceil(h / cell), worst = {}, v = new THREE.Vector3(), m = new THREE.Matrix4(), l = new THREE.Matrix4(); let time = 0
          for (let k = 0; k < 8; k++) { // 20 秒微風裡取 8 個時間點，留最糟的
            for (let i = 0; i < 75; i++) { time += 1 / 30; p.setPointer(new THREE.Ray(), new THREE.Vector2(9, 9)); p.update(1 / 30, time) }
            rig.position.set(x, -0.2 + Math.sin(time * 1.1) * 0.05, 0); rig.updateMatrixWorld(true); const depth = new Float32Array(cw * ch).fill(1e9)
            p.group.traverse((o) => { if (!o.isMesh || !o.visible || !o.parent.visible) return; const A = o.geometry.attributes.position; for (let c = 0; c < (o.count ?? 1); c++) { m.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(c, l); m.multiply(l) } for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(m); const d = z - v.z; v.project(eye); const cx = Math.floor((v.x + 1) / 2 * cw), cy = Math.floor((1 - v.y) / 2 * ch); if (cx >= 0 && cy >= 0 && cx < cw && cy < ch) { const j = cy * cw + cx; if (d < depth[j]) depth[j] = d } } } })
            for (const [n, pts] of Object.entries(parts)) { let c = 0; for (const q of pts) { v.copy(q).applyMatrix4(rig.matrixWorld); const d = z - v.z; v.project(eye); const j = Math.floor((1 - v.y) / 2 * ch) * cw + Math.floor((v.x + 1) / 2 * cw); if (depth[j] < d - 0.02) c++ } worst[n] = Math.max(worst[n] ?? 0, Math.round(c / pts.length * 100)) }
            for (const [n, [x0, y0, x1, y1]] of Object.entries(ui)) { let c = 0, t = 0; for (let yy = Math.floor(y0 / cell); yy <= y1 / cell; yy++) for (let xx = Math.floor(x0 / cell); xx <= x1 / cell; xx++) { t++; if (depth[yy * cw + xx] < 1e8) c++ } worst[n] = Math.max(worst[n] ?? 0, Math.round(c / t * 100)) }
          }
          out[id][name + '遮住%'] = worst
        }
        p.dispose()
      }
      return out
    }, ids), null, 0).replace(/},"/g, '},\n"'))
  } else if (mode === 'check') { // 不繪圖，只算彈簧：和一份沒人碰的植物逐格相減
    await blank()
    const r = await page.evaluate(async (ids) => {
      const THREE = await import('/node_modules/three/build/three.module.js').catch(() => null), { createPlants } = await import('/src/plants/index.js'), out = {}
      if (!THREE) return '載不到 three'
      const eye = new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 200); eye.position.z = 9; eye.updateMatrixWorld()
      const rc = new THREE.Raycaster(), ndc = new THREE.Vector2()
      for (const id of ids) for (const [label, dts] of [['60fps', () => 1 / 60], ['忽快忽慢', (i) => [0.008, 0.1, 0.016, 0.05][i % 4]]]) {
        const A = createPlants(), B = createPlants(), rig = new THREE.Group(); rig.rotation.set(0.27, -0.42, -0.12); rig.position.set(-0.2, -0.2, 0)
        for (const p of [A, B]) { p.group.position.set(0.2, -0.04, 0.7); rig.add(p.group); p.setTheme(id) } rig.updateMatrixWorld(true)
        let time = 0, i = 0, peak = 0, bad = 0
        const diff = () => { const a = A.debug().flat(), b = B.debug().flat(); return a.map((x, k) => x - b[k]) }, big = (d) => Math.max(...d.map(Math.abs))
        const run = (sec, at) => { const log = []; for (let t = 0; t < sec;) { const dt = dts(i++); t += dt; time += dt; const [x, y] = at(t / sec); ndc.set(x, y); rc.setFromCamera(ndc, eye); A.setPointer(rc.ray, ndc); B.setPointer(rc.ray, new THREE.Vector2(9, 9)); A.update(dt, time); B.update(dt, time); const d = diff(); if (!d.every(Number.isFinite)) bad++; peak = Math.max(peak, big(d)); log.push([t, d]) } return log }
        run(1, () => [9, 9]); run(0.35, (k) => [-0.95 + k * 0.6, -0.45])
        const hold = run(9, () => [-0.35, -0.45]).filter(([t]) => t > 8).map(([, d]) => d), hold1 = Math.max(...hold[0].map((_, k) => Math.max(...hold.map((d) => d[k])) - Math.min(...hold.map((d) => d[k]))))
        const free = run(6, () => [9, 9]), k = hold[0].reduce((m, x, j, a) => (Math.abs(x) > Math.abs(a[m]) ? j : m), 0), sig = free.map(([, d]) => d[k]); let flips = 0, sgn = Math.sign(sig[0]); for (const x of sig) if (Math.abs(x) > 0.01 && Math.sign(x) !== sgn) { flips++; sgn = Math.sign(x) }
        const settle = free.findLast(([, d]) => big(d) > 0.02)?.[0] ?? 0
        run(3, (q) => [Math.sin(q * 90) * 0.9, Math.cos(q * 70) * 0.9]) // 亂甩
        const wild = peak; const end = big(run(6, () => [9, 9]).at(-1)[1])
        out[`${id} ${label}`] = { 最大彎曲: +wild.toFixed(2), 停住時抖動: +hold1.toFixed(4), 放開後過中線次數: flips, 幾秒靜下來: +settle.toFixed(1), 亂甩後殘留: +end.toFixed(4), 壞值: bad }
        A.dispose(); B.dispose()
      }
      for (const id of ids) { // 點花
        const p = createPlants(), rig = new THREE.Group(), off = new THREE.Vector2(9, 9); rig.rotation.set(0.27, -0.42, -0.12); rig.position.set(-0.2, -0.2, 0); rig.scale.setScalar(0.94); p.group.position.set(0.2, -0.04, 0.7); rig.add(p.group); p.setTheme(id); rig.updateMatrixWorld(true)
        let time = 0, hit = 0, miss = 0, i = 0; const run = (s) => { for (let t = 0; t < s; t += 1 / 60) { time += 1 / 60; p.setPointer(rc.ray, off); p.update(1 / 60, time) } }, tap = (x, y) => { rc.setFromCamera(ndc.set(x, y), eye); return p.tap(rc.ray) }
        run(0.5); const falling = () => p.group.children.find((o) => o.isInstancedMesh)
        for (const [x, y] of [[0.95, 0.9], [-0.95, 0.9], [0.9, -0.9], [0.25, 0.42]]) if (tap(x, y)) miss++ // 空白處和頂蓋
        for (; i < 60; i++) { if (tap(-0.5 + (i % 10) * 0.07, 0.1 - Math.floor(i / 10) * 0.16)) hit++; run(0.05) }
        const wild = Math.max(...p.debug().flat().map(Math.abs)); run(6); const calm = falling().visible
        rig.rotation.y += Math.PI; rig.updateMatrixWorld(true); let back = 0; for (let k = 0; k < 9; k++) if (tap(-0.12 + (k % 3) * 0.1, -0.12 + Math.floor(k / 3) * 0.1)) back++
        const vine = () => { const m = new THREE.Matrix4(), a = []; p.group.traverse((o) => { if (o.isInstancedMesh && o.parent !== p.group) { o.getMatrixAt(o.count - 1, m); a.push(new THREE.Vector3().setFromMatrixPosition(m).add(p.group.position)) } }); return a }
        const v0 = vine(); p.group.position.z += 0.35; p.update(0, time); const v1 = vine(), stay = v0.filter((a, k) => a.distanceTo(v1[k]) < 0.01).length
        const t0 = performance.now(); run(4); out[`${id} 點花`] = { 點60下中幾下: hit, 空白處誤中: miss, 連點最大彎曲: +wild.toFixed(2), 六秒後還有花瓣: calm, 背面機身誤中: back, 鏡頭伸出時留在機身的實例: `${stay}/${v0.length}`, 每格毫秒: +((performance.now() - t0) / 240).toFixed(2) }; p.dispose()
      }
      // 微風 20 秒內，有沒有任何頂點進到左下按鈕（1600x900 的 x 40～403、y 762～860）
      const v = new THREE.Vector3(), m4 = new THREE.Matrix4(), off = new THREE.Vector2(9, 9)
      for (const id of ids) {
        const p = createPlants(), rig = new THREE.Group(); rig.rotation.set(0.27, -0.42, -0.12); rig.scale.setScalar(0.94); p.group.position.set(0.2, -0.04, 0.7); rig.add(p.group); p.setTheme(id)
        let time = 0, hit = 0, low = 0; const who = {}
        for (let k = 0; k < 24; k++) {
          for (let i = 0; i < 50; i++) { time += 1 / 60; p.setPointer(rc.ray, off); p.update(1 / 60, time) }
          rig.position.set(-0.2, -0.2 + Math.sin(time * 1.1) * 0.05, 0); rig.updateMatrixWorld(true)
          p.group.traverse((o) => { if (!o.isMesh || !o.parent.visible) return; const P = o.geometry.attributes.position; for (let c = 0; c < (o.count ?? 1); c++) { m4.copy(o.matrixWorld); if (o.isInstancedMesh) { const l = new THREE.Matrix4(); o.getMatrixAt(c, l); m4.multiply(l) } for (let i = 0; i < P.count; i += 2) { v.fromBufferAttribute(P, i).applyMatrix4(m4).project(eye); const x = (v.x + 1) * 800, y = (1 - v.y) * 450; if (x > 30 && x < 413) { low = Math.max(low, y); if (y > 762 && y < 870) { hit++; const n = `${o.type}:${P.count}`; who[n] = (who[n] ?? 0) + 1 } } } } })
        }
        out[`${id} 按鈕`] = { 碰到的頂點: hit, 按鈕上方最低點y: Math.round(low), ...who }; p.dispose()
      }
      return out
    }, ids); console.log(r)
  } else {
    const theme = args[0] ?? 'orchard', clip = { x: 60, y: 330, width: 900, height: 560 }
    await open('all', `view=hero&theme=${theme}&t=1`); await snap(`動作_${theme}_1掃過前`, clip)
    const go = (x, y, s) => page.evaluate(([x, y, s]) => { window.__pointer(x, y); window.__step(s) }, [x, y, s])
    for (let i = 0; i <= 10; i++) await go(-0.95 + i * 0.06, -0.45, 1 / 30)
    await snap(`動作_${theme}_2推開`, clip)
    await go(9, 9, 0.25); await snap(`動作_${theme}_3回彈a`, clip); await go(9, 9, 0.3); await snap(`動作_${theme}_4回彈b`, clip); await go(9, 9, 4); await snap(`動作_${theme}_5停住`, clip)
  }
} catch (e) { console.error(e.message); code = 1 } finally { await browser.close(); await server?.close(); if (process.env.CLEAN) rmSync(cacheDir, { recursive: true, force: true }); log('結束') }
process.exit(code)
